import "server-only";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { HttpError } from "@/lib/auth";
import type { StructuredCall, StructuredResult } from "./anthropic";

/**
 * Appel Gemini (API Google AI Studio, offre gratuite possible) avec sortie
 * JSON contrainte par le même schéma zod que pour Claude, puis validée.
 * Les blocs de contenu au format Anthropic (texte / image base64) sont
 * convertis en « parts » Gemini.
 */

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

function toParts(blocks: unknown): Part[] {
  if (typeof blocks === "string") return [{ text: blocks }];
  const out: Part[] = [];
  for (const b of (blocks as { type: string; text?: string; source?: { type: string; media_type?: string; data?: string } }[]) ?? []) {
    if (b.type === "text" && b.text) out.push({ text: b.text });
    else if (b.type === "image" && b.source?.type === "base64" && b.source.data) {
      out.push({ inline_data: { mime_type: b.source.media_type ?? "image/png", data: b.source.data } });
    }
  }
  return out.length ? out : [{ text: "" }];
}

/** Ramène le JSON Schema produit par zod au sous-ensemble accepté par Gemini. */
export function toGeminiSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toGeminiSchema);
  if (!node || typeof node !== "object") return node;
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) {
    if (k === "$schema") continue;
    if (k === "const") { out.enum = [v]; continue; }
    if (k === "properties" && v && typeof v === "object") {
      out.properties = Object.fromEntries(Object.entries(v).map(([p, s]) => [p, toGeminiSchema(s)]));
      continue;
    }
    out[k] = toGeminiSchema(v);
  }
  // type: ["string", "null"] → anyOf (forme la plus largement acceptée)
  if (Array.isArray(out.type)) {
    const types = out.type as string[];
    delete out.type;
    const rest = { ...out };
    return { anyOf: types.map((t) => (t === "null" ? { type: "null" } : { ...rest, type: t })) };
  }
  return out;
}

interface GeminiResponse {
  error?: { message?: string; status?: string };
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; cachedContentTokenCount?: number };
  modelVersion?: string;
}

async function post(model: string, body: unknown): Promise<{ res: Response; json: GeminiResponse }> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": serverEnv.geminiKey()! },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(280_000),
  });
  const json = (await res.json().catch(() => ({}))) as GeminiResponse;
  return { res, json };
}

function geminiError(status: number, message: string): HttpError {
  if (status === 429) {
    return new HttpError(429, "Quota gratuit Gemini atteint pour le moment : patientez une minute (ou jusqu'à demain pour le quota journalier), puis réessayez.");
  }
  if (status === 401 || status === 403) return new HttpError(502, "Clé GEMINI_API_KEY invalide ou non autorisée.");
  if (status === 404) return new HttpError(502, `Modèle Gemini introuvable (${serverEnv.geminiTextModel()}). Réglez GEMINI_TEXT_MODEL.`);
  return new HttpError(502, `Gemini : ${message.slice(0, 300)}`);
}

export async function callGemini<S extends z.ZodType>(call: StructuredCall<S>): Promise<StructuredResult<z.infer<S>>> {
  const model = serverEnv.geminiTextModel();
  const jsonSchema = toGeminiSchema(z.toJSONSchema(call.schema));
  const contents = [
    ...(call.history ?? []).map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: toParts(m.content) })),
    { role: "user", parts: toParts(call.content) },
  ];
  const systemText = [call.system, call.cachedContext].filter(Boolean).join("\n\n");
  const base = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents,
  };
  const maxOutputTokens = Math.min(call.maxTokens ?? 16000, 65_536);

  let { res, json } = await post(model, {
    ...base,
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: jsonSchema, maxOutputTokens },
  });
  // Schéma refusé par l'API (trop complexe, mot-clé non pris en charge…) :
  // on le passe dans la consigne plutôt qu'en contrainte ; zod valide ensuite.
  if (res.status === 400) {
    const withSchema = {
      ...base,
      contents: [
        ...contents.slice(0, -1),
        { role: "user", parts: [...contents[contents.length - 1].parts, { text: `\n\nRéponds UNIQUEMENT par un objet JSON conforme à ce JSON Schema :\n${JSON.stringify(jsonSchema)}` }] },
      ],
    };
    ({ res, json } = await post(model, { ...withSchema, generationConfig: { responseMimeType: "application/json", maxOutputTokens } }));
  }
  if (!res.ok) throw geminiError(res.status, json.error?.message ?? res.statusText);
  if (json.promptFeedback?.blockReason) {
    throw new HttpError(422, `Gemini a décliné cette demande (${json.promptFeedback.blockReason}). Reformulez et réessayez.`);
  }
  const cand = json.candidates?.[0];
  const reason = cand?.finishReason ?? "";
  if (reason === "MAX_TOKENS") {
    throw new HttpError(502, "Réponse IA tronquée (limite de longueur atteinte). Réessayez avec une demande plus ciblée.");
  }
  if (["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "RECITATION", "SPII"].includes(reason)) {
    throw new HttpError(422, `Gemini a décliné cette demande (${reason}). Reformulez et réessayez.`);
  }
  const text = (cand?.content?.parts ?? []).filter((p) => !p.thought && p.text).map((p) => p.text).join("");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HttpError(502, "Réponse IA illisible : la sortie n'est pas un JSON valide. Réessayez.");
  }
  const parsed = call.schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(502, `Réponse IA incomplète (${issue?.path.join(".") || "racine"} : ${issue?.message ?? "format inattendu"}). Réessayez.`);
  }
  const u = json.usageMetadata ?? {};
  return {
    data: parsed.data as z.infer<S>,
    model: json.modelVersion ?? model,
    provider: "gemini",
    usage: {
      input_tokens: u.promptTokenCount ?? 0,
      output_tokens: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
      cache_read_input_tokens: u.cachedContentTokenCount ?? 0,
    },
  };
}

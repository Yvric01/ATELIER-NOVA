import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { HttpError } from "@/lib/auth";
import { callGemini } from "./gemini-text";

let client: Anthropic | null = null;
export function anthropic() {
  const apiKey = serverEnv.anthropicKey();
  if (!apiKey) {
    throw new HttpError(
      503,
      "L'IA n'est pas configurée : ajoutez GEMINI_API_KEY (gratuit) ou ANTHROPIC_API_KEY dans les variables d'environnement du serveur.",
    );
  }
  client ??= new Anthropic({ apiKey, maxRetries: 2, timeout: 280_000 });
  return client;
}

export type Effort = "low" | "medium" | "high";

export interface StructuredCall<S extends z.ZodType> {
  system: string;
  /** Bloc de contexte stable (bibliothèque, guide) mis en cache entre les appels. */
  cachedContext?: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  history?: Anthropic.Beta.BetaMessageParam[];
  schema: S;
  effort?: Effort;
  maxTokens?: number;
}

export interface StructuredResult<T> {
  data: T;
  model: string;
  /** Fournisseur ayant répondu (journalisation des coûts). */
  provider: string;
  usage: Record<string, unknown>;
}

/**
 * Appel Claude avec sortie JSON contrainte par un schéma zod (structured outputs),
 * validée côté SDK. Repli serveur automatique (`fallbacks: "default"`) si le
 * modèle principal décline la requête.
 */
export async function callStructured<S extends z.ZodType>(call: StructuredCall<S>): Promise<StructuredResult<z.infer<S>>> {
  const provider = serverEnv.textProvider();
  if (provider === "gemini") return callGemini(call);
  if (provider === "none") {
    throw new HttpError(
      503,
      "L'IA n'est pas configurée : ajoutez GEMINI_API_KEY (gratuit) ou ANTHROPIC_API_KEY dans les variables d'environnement du serveur.",
    );
  }
  return callClaude(call);
}

/** Schémas dont la grammaire stricte a été refusée par l'API (trop volumineuse) : on passe directement au mode consigne. */
const tooLargeForStrict = new WeakSet<z.ZodType>();

async function callClaude<S extends z.ZodType>(call: StructuredCall<S>): Promise<StructuredResult<z.infer<S>>> {
  if (!tooLargeForStrict.has(call.schema)) {
    try {
      return await callClaudeStrict(call);
    } catch (e) {
      // « The compiled grammar is too large » : le schéma (DesignSpec complète)
      // dépasse la limite des sorties strictes. Ce refus intervient avant toute
      // génération : on bascule sur le schéma fourni en consigne + validation zod.
      if (e instanceof Anthropic.BadRequestError && /grammar|schema/i.test(e.message)) {
        tooLargeForStrict.add(call.schema);
      } else {
        throw e;
      }
    }
  }
  return callClaudeGuided(call);
}

function systemBlocks(call: StructuredCall<z.ZodType>, extra?: string): Anthropic.Beta.BetaTextBlockParam[] {
  const system: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: call.system }];
  if (call.cachedContext) system.push({ type: "text", text: call.cachedContext, cache_control: { type: "ephemeral" } });
  else system[0].cache_control = { type: "ephemeral" };
  if (extra) system.push({ type: "text", text: extra });
  return system;
}

function checkStop(stop: string | null) {
  if (stop === "refusal") {
    throw new HttpError(422, "Le modèle a décliné cette demande. Reformulez le brief et réessayez.");
  }
  if (stop === "max_tokens") {
    throw new HttpError(502, "Réponse IA tronquée (limite de longueur atteinte). Réessayez avec une demande plus ciblée.");
  }
}

async function callClaudeStrict<S extends z.ZodType>(call: StructuredCall<S>): Promise<StructuredResult<z.infer<S>>> {
  // Streaming : évite les délais d'expiration HTTP sur les sorties longues
  // (collections, dossiers techniques) ; finalMessage() renvoie la sortie validée.
  const stream = anthropic().beta.messages.stream({
    model: serverEnv.anthropicModel(),
    max_tokens: call.maxTokens ?? 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: call.effort ?? "medium", format: betaZodOutputFormat(call.schema) },
    system: systemBlocks(call),
    messages: [...(call.history ?? []), { role: "user", content: call.content }],
  });
  const response = await stream.finalMessage();
  checkStop(response.stop_reason);
  if (!response.parsed_output) {
    throw new HttpError(502, "Réponse IA illisible : la sortie ne respecte pas le format attendu.");
  }
  return {
    data: response.parsed_output as z.infer<S>,
    model: response.model,
    provider: "anthropic",
    usage: response.usage as unknown as Record<string, unknown>,
  };
}

/** Extrait l'objet JSON d'une réponse texte (tolère un bloc ```json). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no json");
  return JSON.parse(body.slice(start, end + 1));
}

async function callClaudeGuided<S extends z.ZodType>(call: StructuredCall<S>): Promise<StructuredResult<z.infer<S>>> {
  const jsonSchema = z.toJSONSchema(call.schema) as Record<string, unknown>;
  delete jsonSchema.$schema;
  const instruction = `FORMAT DE RÉPONSE OBLIGATOIRE : réponds uniquement par un objet JSON valide (sans texte autour) conforme à ce JSON Schema :\n${JSON.stringify(jsonSchema)}`;
  const stream = anthropic().beta.messages.stream({
    model: serverEnv.anthropicModel(),
    max_tokens: call.maxTokens ?? 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: call.effort ?? "medium" },
    system: systemBlocks(call, instruction),
    messages: [...(call.history ?? []), { role: "user", content: call.content }],
  });
  const response = await stream.finalMessage();
  checkStop(response.stop_reason);
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch {
    throw new HttpError(502, "Réponse IA illisible : la sortie n'est pas un JSON valide. Réessayez.");
  }
  const parsed = call.schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(502, `Réponse IA incomplète (${issue?.path.join(".") || "racine"} : ${issue?.message ?? "format inattendu"}). Réessayez.`);
  }
  return {
    data: parsed.data as z.infer<S>,
    model: response.model,
    provider: "anthropic",
    usage: response.usage as unknown as Record<string, unknown>,
  };
}

/** Convertit une image stockée en bloc image pour Claude. */
export function imageBlock(base64: string, mediaType: string): Anthropic.Beta.BetaImageBlockParam {
  const mt = (["image/jpeg", "image/png", "image/gif", "image/webp"].includes(mediaType) ? mediaType : "image/png") as
    | "image/jpeg"
    | "image/png"
    | "image/gif"
    | "image/webp";
  return { type: "image", source: { type: "base64", media_type: mt, data: base64 } };
}

import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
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

async function callClaude<S extends z.ZodType>(call: StructuredCall<S>): Promise<StructuredResult<z.infer<S>>> {
  const model = serverEnv.anthropicModel();
  const system: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: call.system }];
  if (call.cachedContext) system.push({ type: "text", text: call.cachedContext, cache_control: { type: "ephemeral" } });
  else system[0].cache_control = { type: "ephemeral" };

  // Streaming : évite les délais d'expiration HTTP sur les sorties longues
  // (collections, dossiers techniques) ; finalMessage() renvoie la sortie validée.
  const stream = anthropic().beta.messages.stream({
    model,
    max_tokens: call.maxTokens ?? 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: call.effort ?? "medium", format: betaZodOutputFormat(call.schema) },
    system,
    messages: [...(call.history ?? []), { role: "user", content: call.content }],
  });
  const response = await stream.finalMessage();

  if (response.stop_reason === "refusal") {
    throw new HttpError(422, "Le modèle a décliné cette demande. Reformulez le brief et réessayez.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new HttpError(502, "Réponse IA tronquée (limite de longueur atteinte). Réessayez avec une demande plus ciblée.");
  }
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

/** Convertit une image stockée en bloc image pour Claude. */
export function imageBlock(base64: string, mediaType: string): Anthropic.Beta.BetaImageBlockParam {
  const mt = (["image/jpeg", "image/png", "image/gif", "image/webp"].includes(mediaType) ? mediaType : "image/png") as
    | "image/jpeg"
    | "image/png"
    | "image/gif"
    | "image/webp";
  return { type: "image", source: { type: "base64", media_type: mt, data: base64 } };
}

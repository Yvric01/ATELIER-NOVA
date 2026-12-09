import "server-only";
import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { ZodError } from "zod";
import { HttpError } from "@/lib/auth";

/** Transforme toute erreur en réponse JSON lisible, sans divulguer de secret. */
export function errorResponse(err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
  if (err instanceof ZodError) {
    return NextResponse.json({ error: "Requête invalide", details: err.issues.slice(0, 5) }, { status: 400 });
  }
  if (err instanceof Anthropic.AuthenticationError) {
    return NextResponse.json({ error: "Clé API Anthropic invalide ou absente." }, { status: 502 });
  }
  if (err instanceof Anthropic.RateLimitError) {
    return NextResponse.json({ error: "Limite de débit Anthropic atteinte, réessayez dans un instant." }, { status: 429 });
  }
  if (err instanceof Anthropic.APIError) {
    return NextResponse.json({ error: describeAnthropicError(err) }, { status: 502 });
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Erreur inattendue";
  return NextResponse.json({ error: message }, { status: 500 });
}

/**
 * Message d'erreur Anthropic lisible. Le texte renvoyé par l'API ne contient
 * pas de secret (jamais la clé) : on le transmet pour que l'administrateur
 * sache quoi corriger (crédit, modèle, paramètre…).
 */
function describeAnthropicError(err: InstanceType<typeof Anthropic.APIError>): string {
  const body = err.error as { error?: { message?: string } } | undefined;
  const detail = (body?.error?.message ?? "").slice(0, 300);
  if (/credit balance/i.test(detail)) {
    return "Crédit Anthropic insuffisant : ajoutez du crédit dans console.anthropic.com › Billing, puis réessayez.";
  }
  if (err.status === 404) {
    return `Modèle IA indisponible pour ce compte (${serverEnvModel()}). ${detail}`.trim();
  }
  return `Erreur du service IA (${err.status ?? "réseau"})${detail ? ` : ${detail}` : "."}`;
}

function serverEnvModel() {
  return process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5";
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Corps JSON invalide");
  }
}

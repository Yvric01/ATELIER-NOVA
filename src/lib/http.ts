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
    return NextResponse.json({ error: `Erreur du service IA (${err.status ?? "réseau"}).` }, { status: 502 });
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Erreur inattendue";
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Corps JSON invalide");
  }
}

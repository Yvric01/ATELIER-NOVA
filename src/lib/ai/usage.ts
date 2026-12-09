import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { HttpError } from "@/lib/auth";

/** Plafond quotidien par utilisateur : protège le budget API. */
export async function assertQuota(supabase: SupabaseClient, userId: string, kind: "text" | "image") {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  let q = supabase
    .from("studio_generations")
    .select("id", { count: "exact", head: true })
    .eq("created_by", userId)
    .gte("created_at", since.toISOString());
  q = kind === "image" ? q.eq("kind", "render") : q.neq("kind", "render");
  const { count, error } = await q;
  if (error) throw new HttpError(500, "Impossible de vérifier le quota IA");
  const limit = kind === "image" ? serverEnv.dailyImageLimit() : serverEnv.dailyAiLimit();
  if ((count ?? 0) >= limit) {
    throw new HttpError(429, `Quota quotidien atteint (${limit} ${kind === "image" ? "rendus" : "appels IA"}). Ajustable via ${kind === "image" ? "IMAGE_DAILY_LIMIT" : "AI_DAILY_LIMIT"}.`);
  }
}

export async function recordGeneration(
  supabase: SupabaseClient,
  row: {
    userId: string;
    projectId?: string | null;
    collectionId?: string | null;
    kind: string;
    provider: string;
    model?: string | null;
    status?: "succeeded" | "failed";
    input?: unknown;
    output?: unknown;
    usage?: unknown;
    error?: string | null;
  },
): Promise<string | null> {
  const { data, error } = await supabase
    .from("studio_generations")
    .insert({
      created_by: row.userId,
      project_id: row.projectId ?? null,
      collection_id: row.collectionId ?? null,
      kind: row.kind,
      provider: row.provider,
      model: row.model ?? null,
      status: row.status ?? "succeeded",
      input: row.input ?? {},
      output: row.output ?? null,
      usage: row.usage ?? null,
      error: row.error ?? null,
    })
    .select("id")
    .single();
  if (error) {
    console.warn("generation log failed", error.message);
    return null;
  }
  return data.id as string;
}

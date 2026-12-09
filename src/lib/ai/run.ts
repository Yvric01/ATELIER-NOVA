import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { recordGeneration } from "./usage";
import { serverEnv } from "@/lib/env";
import type { StructuredResult } from "./anthropic";

/** Exécute un appel IA en journalisant succès ou échec (traçabilité des coûts). */
export async function runLogged<T>(
  supabase: SupabaseClient,
  meta: { userId: string; projectId?: string | null; collectionId?: string | null; kind: string; input: unknown },
  fn: () => Promise<StructuredResult<T>>,
): Promise<{ result: StructuredResult<T>; generationId: string | null }> {
  try {
    const result = await fn();
    const generationId = await recordGeneration(supabase, {
      ...meta, provider: result.provider, model: result.model, output: result.data, usage: result.usage,
    });
    return { result, generationId };
  } catch (e) {
    await recordGeneration(supabase, { ...meta, provider: serverEnv.textProvider(), status: "failed", error: e instanceof Error ? e.message.slice(0, 500) : "erreur" });
    throw e;
  }
}

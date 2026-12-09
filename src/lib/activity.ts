import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Enregistre une entrée d'historique (n'interrompt jamais l'action principale). */
export async function logActivity(
  supabase: SupabaseClient,
  userId: string,
  projectId: string | null,
  action: string,
  details: Record<string, unknown> = {},
) {
  const { error } = await supabase
    .from("studio_activity")
    .insert({ project_id: projectId, user_id: userId, action, details });
  if (error) console.warn("activity log failed", error.message);
}

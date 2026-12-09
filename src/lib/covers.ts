import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeSpec } from "@/lib/design/defaults";
import type { DesignSpec } from "@/lib/design/spec";

/**
 * Spec représentative de chaque projet : dernière version sauvegardée,
 * sinon concept sélectionné, sinon dernier concept.
 */
export async function coverSpecs(supabase: SupabaseClient, projectIds: string[]): Promise<Record<string, DesignSpec>> {
  if (!projectIds.length) return {};
  const out: Record<string, DesignSpec> = {};
  const { data: versions } = await supabase
    .from("studio_versions")
    .select("project_id, spec, version_number")
    .in("project_id", projectIds)
    .order("version_number", { ascending: false });
  for (const v of versions ?? []) if (!out[v.project_id]) out[v.project_id] = normalizeSpec(v.spec);
  const missing = projectIds.filter((id) => !out[id]);
  if (missing.length) {
    const { data: concepts } = await supabase
      .from("studio_concepts")
      .select("project_id, spec, is_selected, created_at")
      .in("project_id", missing)
      .order("is_selected", { ascending: false })
      .order("created_at", { ascending: false });
    for (const c of concepts ?? []) if (!out[c.project_id]) out[c.project_id] = normalizeSpec(c.spec);
  }
  return out;
}

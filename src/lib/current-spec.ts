import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeSpec } from "@/lib/design/defaults";
import type { Concept, Project, Version } from "@/lib/types";
import type { DesignSpec } from "@/lib/design/spec";

/** Spec de travail : version demandée > dernière version > concept retenu > dernier concept. */
export async function currentSpec(supabase: SupabaseClient, project: Project, versionId?: string | null): Promise<{
  spec: DesignSpec | null; version: Version | null; concept: Concept | null;
}> {
  let version: Version | null = null;
  if (versionId) {
    const { data } = await supabase.from("studio_versions").select("*").eq("id", versionId).eq("project_id", project.id).maybeSingle<Version>();
    version = data;
  }
  if (!version) {
    const { data } = await supabase.from("studio_versions").select("*").eq("project_id", project.id).order("version_number", { ascending: false }).limit(1).maybeSingle<Version>();
    version = data;
  }
  let concept: Concept | null = null;
  const cid = version?.concept_id ?? project.selected_concept_id;
  if (cid) {
    const { data } = await supabase.from("studio_concepts").select("*").eq("id", cid).maybeSingle<Concept>();
    concept = data;
  }
  if (!concept) {
    const { data } = await supabase.from("studio_concepts").select("*").eq("project_id", project.id).order("created_at", { ascending: false }).limit(1).maybeSingle<Concept>();
    concept = data;
  }
  const raw = version?.spec ?? concept?.spec ?? null;
  return { spec: raw ? normalizeSpec(raw) : null, version, concept };
}

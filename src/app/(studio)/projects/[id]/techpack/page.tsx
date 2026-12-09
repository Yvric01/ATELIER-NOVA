import { loadProject } from "@/lib/project-context";
import { signedUrls } from "@/lib/data";
import type { TechPack } from "@/lib/ai/schemas";
import type { DesignSpec } from "@/lib/design/spec";
import type { Concept } from "@/lib/types";
import { categoryLabel, seasonLabel, statusLabel } from "@/lib/constants";
import { TechpackView } from "./techpack";

export default async function TechpackPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ version?: string; tp?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { project, supabase, editable } = await loadProject(id);
  const [{ data: packs }, { data: versions }, { data: logos }] = await Promise.all([
    supabase.from("studio_techpacks").select("id, version_id, concept_id, created_at, updated_at, content, spec").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("studio_versions").select("id, version_number, label").eq("project_id", id).order("version_number", { ascending: false }),
    supabase.from("studio_assets").select("id, storage_path").eq("project_id", id).eq("kind", "logo"),
  ]);
  const list = (packs ?? []) as { id: string; version_id: string | null; concept_id: string | null; created_at: string; updated_at: string; content: TechPack; spec: DesignSpec }[];
  const current = list.find((p) => p.id === sp.tp) ?? (sp.version ? list.find((p) => p.version_id === sp.version) : null) ?? (sp.version ? null : list[0]) ?? null;
  let concept: Pick<Concept, "title" | "palette"> | null = null;
  if (current?.concept_id) {
    const { data } = await supabase.from("studio_concepts").select("title, palette").eq("id", current.concept_id).maybeSingle();
    concept = data as Pick<Concept, "title" | "palette"> | null;
  }
  const urls = await signedUrls(supabase, (logos ?? []).map((l) => l.storage_path as string));
  const vs = (versions ?? []) as { id: string; version_number: number; label: string | null }[];
  return (
    <TechpackView
      key={current?.id ?? `new-${sp.version ?? ""}`}
      project={{ id: project.id, name: project.name, category: categoryLabel(project.category), season: seasonLabel(project.season), status: statusLabel(project.status) }}
      editable={editable}
      pack={current}
      conceptTitle={concept?.title ?? null}
      packs={list.map((p) => ({ id: p.id, created_at: p.created_at, version: vs.find((v) => v.id === p.version_id)?.version_number ?? null }))}
      versions={vs}
      targetVersion={sp.version ?? null}
      logos={Object.fromEntries((logos ?? []).map((l) => [l.id as string, urls[l.storage_path as string]]).filter(([, u]) => u))}
    />
  );
}

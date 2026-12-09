import { loadProject } from "@/lib/project-context";
import { getMaterials, signedUrls } from "@/lib/data";
import { defaultSpec, normalizeSpec } from "@/lib/design/defaults";
import { CATEGORY_IDS, type CategoryId } from "@/lib/design/spec";
import { imageProviderStatus } from "@/lib/ai/images";
import type { Concept, PaletteColor, Version } from "@/lib/types";
import { Editor } from "./editor";

export default async function EditorPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ concept?: string; version?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { project, supabase, editable } = await loadProject(id);
  const [{ data: concepts }, { data: versions }, materials, { data: logos }] = await Promise.all([
    supabase.from("studio_concepts").select("id, title, palette, spec, is_selected, created_at").eq("project_id", id).order("created_at"),
    supabase.from("studio_versions").select("id, version_number, label, concept_id, spec, created_at").eq("project_id", id).order("version_number", { ascending: false }),
    getMaterials(supabase),
    supabase.from("studio_assets").select("id, storage_path, caption").eq("project_id", id).eq("kind", "logo"),
  ]);
  const cs = (concepts ?? []) as Pick<Concept, "id" | "title" | "palette" | "spec" | "is_selected" | "created_at">[];
  const vs = (versions ?? []) as Pick<Version, "id" | "version_number" | "label" | "concept_id" | "spec" | "created_at">[];

  // Point de départ : version demandée > concept demandé > dernière version > concept retenu > dernier concept > gabarit
  let base: { kind: "version" | "concept" | "blank"; id: string | null; label: string; conceptId: string | null; spec: unknown };
  const v = (sp.version && vs.find((x) => x.id === sp.version)) || null;
  const c = (sp.concept && cs.find((x) => x.id === sp.concept)) || null;
  const selected = cs.find((x) => x.is_selected) ?? cs.at(-1);
  if (v) base = { kind: "version", id: v.id, label: `Version ${v.version_number}${v.label ? ` — ${v.label}` : ""}`, conceptId: v.concept_id, spec: v.spec };
  else if (c) base = { kind: "concept", id: c.id, label: `Concept « ${c.title} »`, conceptId: c.id, spec: c.spec };
  else if (vs[0]) base = { kind: "version", id: vs[0].id, label: `Version ${vs[0].version_number}${vs[0].label ? ` — ${vs[0].label}` : ""}`, conceptId: vs[0].concept_id, spec: vs[0].spec };
  else if (selected) base = { kind: "concept", id: selected.id, label: `Concept « ${selected.title} »`, conceptId: selected.id, spec: selected.spec };
  else {
    const cat: CategoryId = CATEGORY_IDS.includes(project.category as CategoryId) ? (project.category as CategoryId) : "tshirt";
    base = { kind: "blank", id: null, label: "Gabarit vierge", conceptId: null, spec: defaultSpec(cat) };
  }

  const palette: PaletteColor[] = (cs.find((x) => x.id === base.conceptId)?.palette ?? []) as PaletteColor[];
  const urls = await signedUrls(supabase, (logos ?? []).map((l) => l.storage_path as string), 3600 * 6);
  return (
    <Editor
      key={`${base.kind}:${base.id}`}
      project={{ id: project.id, name: project.name }}
      editable={editable}
      base={{ ...base, spec: normalizeSpec(base.spec) }}
      palette={palette}
      materials={materials}
      logos={(logos ?? []).map((l) => ({ id: l.id as string, url: urls[l.storage_path as string] ?? "", caption: (l.caption as string) ?? null })).filter((l) => l.url)}
      sources={{
        concepts: cs.map((x) => ({ id: x.id, title: x.title })),
        versions: vs.map((x) => ({ id: x.id, n: x.version_number, label: x.label })),
      }}
      imageProvider={imageProviderStatus()}
    />
  );
}

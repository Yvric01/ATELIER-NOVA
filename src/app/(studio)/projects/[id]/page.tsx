import { loadProject } from "@/lib/project-context";
import { signedUrls } from "@/lib/data";
import type { Asset } from "@/lib/types";
import type { BriefAnalysis } from "@/lib/ai/schemas";
import { StudioBrief } from "./studio-brief";

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, supabase, editable } = await loadProject(id);
  const [{ data: assets }, { count }] = await Promise.all([
    supabase.from("studio_assets").select("*").eq("project_id", id).in("kind", ["inspiration", "sketch", "photo", "logo"]).order("created_at"),
    supabase.from("studio_concepts").select("id", { count: "exact", head: true }).eq("project_id", id),
  ]);
  const list = (assets ?? []) as Asset[];
  const urls = await signedUrls(supabase, list.map((a) => a.storage_path));
  return (
    <StudioBrief
      project={project}
      editable={editable}
      assets={list.map((a) => ({ ...a, url: urls[a.storage_path] ?? null }))}
      analysis={(project.brief?.analysis as BriefAnalysis | undefined) ?? null}
      conceptCount={count ?? 0}
    />
  );
}

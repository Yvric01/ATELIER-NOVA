import { loadProject } from "@/lib/project-context";
import { signedUrls } from "@/lib/data";
import type { Asset, Version } from "@/lib/types";
import { Gallery } from "./gallery";

export default async function GalleryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, supabase, editable } = await loadProject(id);
  const [{ data: versions }, { data: assets }, { data: members }] = await Promise.all([
    supabase.from("studio_versions").select("*").eq("project_id", id).order("version_number", { ascending: false }),
    supabase.from("studio_assets").select("*").eq("project_id", id).in("kind", ["render", "export"]).order("created_at", { ascending: false }),
    supabase.from("studio_members").select("user_id, email, display_name"),
  ]);
  const list = (assets ?? []) as Asset[];
  const urls = await signedUrls(supabase, list.map((a) => a.storage_path));
  const names = Object.fromEntries((members ?? []).map((m) => [m.user_id, (m.display_name as string) || (m.email as string).split("@")[0]]));
  return (
    <Gallery
      projectId={project.id}
      projectName={project.name}
      editable={editable}
      versions={((versions ?? []) as Version[]).map((v) => ({ ...v, author: v.created_by ? names[v.created_by] ?? null : null }))}
      assets={list.map((a) => ({ ...a, url: urls[a.storage_path] ?? null }))}
    />
  );
}

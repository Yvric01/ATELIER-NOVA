import { loadProject } from "@/lib/project-context";
import type { Concept } from "@/lib/types";
import { ConceptsBoard } from "./board";

export default async function ConceptsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, supabase, editable } = await loadProject(id);
  const { data } = await supabase.from("studio_concepts").select("*").eq("project_id", id).order("created_at", { ascending: true });
  return <ConceptsBoard project={project} editable={editable} concepts={(data ?? []) as Concept[]} />;
}

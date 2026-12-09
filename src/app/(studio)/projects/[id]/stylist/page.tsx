import { loadProject } from "@/lib/project-context";
import { currentSpec } from "@/lib/current-spec";
import type { Message } from "@/lib/types";
import { StylistChat } from "./chat";

export default async function StylistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, supabase, editable } = await loadProject(id);
  const [{ data: messages }, cur] = await Promise.all([
    supabase.from("studio_messages").select("*").eq("project_id", id).order("created_at").limit(200),
    currentSpec(supabase, project),
  ]);
  return (
    <StylistChat
      projectId={project.id}
      season={project.season}
      editable={editable}
      messages={(messages ?? []) as Message[]}
      context={{ spec: cur.spec, label: cur.version ? `Version ${cur.version.version_number}${cur.version.label ? ` — ${cur.version.label}` : ""}` : cur.concept ? `Concept « ${cur.concept.title} »` : null }}
    />
  );
}

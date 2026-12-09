import { loadProject } from "@/lib/project-context";
import type { Member } from "@/lib/types";
import { ProjectSettings } from "./settings";

export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, supabase, editable, isOwner, session } = await loadProject(id);
  const [{ data: members }, { data: access }, { data: collections }] = await Promise.all([
    supabase.from("studio_members").select("*").order("created_at"),
    supabase.from("studio_project_access").select("user_id, permission").eq("project_id", id),
    supabase.from("studio_collections").select("id, name").order("name"),
  ]);
  const ms = (members ?? []) as Member[];
  return (
    <ProjectSettings
      project={project}
      editable={editable}
      canManage={isOwner}
      isAdmin={session.member.role === "admin"}
      owner={ms.find((m) => m.user_id === project.owner_id) ?? null}
      members={ms.filter((m) => m.role !== "admin" && m.user_id !== project.owner_id && m.status === "active")}
      access={Object.fromEntries((access ?? []).map((a) => [a.user_id, a.permission as "view" | "edit"]))}
      collections={(collections ?? []) as { id: string; name: string }[]}
    />
  );
}

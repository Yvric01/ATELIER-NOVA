import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { coverSpecs } from "@/lib/covers";
import type { Project } from "@/lib/types";
import { Dashboard } from "./dashboard";

export const metadata = { title: "Projets" };

export default async function DashboardPage() {
  const { userId, member } = await requireMember();
  const supabase = await createClient();
  const [{ data: projects }, { data: favs }, { data: collections }] = await Promise.all([
    supabase.from("studio_projects").select("*").order("updated_at", { ascending: false }).limit(500),
    supabase.from("studio_favorites").select("project_id").eq("user_id", userId),
    supabase.from("studio_collections").select("id, name"),
  ]);
  const list = (projects ?? []) as Project[];
  const covers = await coverSpecs(supabase, list.map((p) => p.id));
  return (
    <Dashboard
      projects={list}
      favorites={(favs ?? []).map((f) => f.project_id as string)}
      covers={covers}
      collections={(collections ?? []) as { id: string; name: string }[]}
      canCreate={member.role === "admin" || member.can_create_projects}
      userId={userId}
    />
  );
}

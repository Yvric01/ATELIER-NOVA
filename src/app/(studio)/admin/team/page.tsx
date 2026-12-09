import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hasAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import type { Member } from "@/lib/types";
import { Team } from "./team";

export const metadata = { title: "Équipe — Atelier Nova" };

export default async function TeamPage() {
  const { userId } = await requireAdmin();
  const supabase = await createClient();
  const [{ data: members }, { data: access }, { data: projects }] = await Promise.all([
    supabase.from("studio_members").select("*").order("created_at"),
    supabase.from("studio_project_access").select("user_id, project_id, permission"),
    supabase.from("studio_projects").select("id, name"),
  ]);
  const names = Object.fromEntries((projects ?? []).map((p) => [p.id, p.name as string]));
  const shared: Record<string, { name: string; permission: string }[]> = {};
  for (const a of access ?? []) (shared[a.user_id as string] ??= []).push({ name: names[a.project_id as string] ?? "?", permission: a.permission as string });
  return <Team members={(members ?? []) as Member[]} me={userId} shared={shared} adminReady={hasAdminClient()} max={serverEnv.maxCollaborators()} />;
}

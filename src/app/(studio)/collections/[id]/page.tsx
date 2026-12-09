import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { coverSpecs } from "@/lib/covers";
import type { Collection, Project } from "@/lib/types";
import { CollectionDetail } from "./detail";

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId, member } = await requireMember();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: col } = await supabase.from("studio_collections").select("*").eq("id", id).maybeSingle<Collection>();
  if (!col) notFound();
  const [{ data: projects }, { data: others }] = await Promise.all([
    supabase.from("studio_projects").select("*").eq("collection_id", id).order("created_at"),
    supabase.from("studio_projects").select("id, name").is("collection_id", null).eq("is_archived", false).order("name"),
  ]);
  const ps = (projects ?? []) as Project[];
  const covers = await coverSpecs(supabase, ps.map((p) => p.id));
  return (
    <CollectionDetail collection={col} projects={ps} covers={covers} unassigned={(others ?? []) as { id: string; name: string }[]}
      canManage={member.role === "admin" || col.owner_id === userId} />
  );
}

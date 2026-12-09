import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { coverSpecs } from "@/lib/covers";
import type { Collection } from "@/lib/types";
import { CollectionsList } from "./list";

export const metadata = { title: "Collections — Atelier Nova" };

export default async function CollectionsPage() {
  const { member } = await requireMember();
  const supabase = await createClient();
  const [{ data: cols }, { data: projects }] = await Promise.all([
    supabase.from("studio_collections").select("*").order("updated_at", { ascending: false }),
    supabase.from("studio_projects").select("id, collection_id").not("collection_id", "is", null).eq("is_archived", false),
  ]);
  const byCol: Record<string, string[]> = {};
  for (const p of projects ?? []) (byCol[p.collection_id as string] ??= []).push(p.id as string);
  const covers = await coverSpecs(supabase, Object.values(byCol).flatMap((ids) => ids.slice(0, 4)));
  return <CollectionsList collections={(cols ?? []) as Collection[]} byCol={byCol} covers={covers} canCreate={member.role === "admin" || member.can_create_projects} />;
}

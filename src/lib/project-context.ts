import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canEdit } from "@/lib/data";
import type { Project } from "@/lib/types";

/** Charge le projet courant + droits (mis en cache pour la requête). */
export const loadProject = cache(async (id: string) => {
  const session = await requireMember();
  const supabase = await createClient();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: project } = await supabase.from("studio_projects").select("*").eq("id", id).maybeSingle<Project>();
  if (!project) notFound();
  const editable = await canEdit(supabase, id);
  const isOwner = project.owner_id === session.userId || session.member.role === "admin";
  return { session, supabase, project, editable, isOwner };
});

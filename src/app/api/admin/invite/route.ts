import { NextResponse } from "next/server";
import { z } from "zod";
import { apiAdmin } from "@/lib/auth";
import { errorResponse, readJson } from "@/lib/http";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { inviteOrFind } from "@/lib/admin-links";
import { serverEnv } from "@/lib/env";

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  displayName: z.string().trim().max(80).optional().default(""),
  role: z.enum(["admin", "collaborator"]).default("collaborator"),
  canCreateProjects: z.boolean().default(true),
});

/**
 * Invitation d'un membre. Aucun e-mail n'est envoyé automatiquement (le SMTP
 * par défaut de Supabase est très limité) : l'administrateur copie le lien et
 * le transmet lui-même par un canal de confiance.
 */
export async function POST(req: Request) {
  try {
    const { userId } = await apiAdmin();
    if (!hasAdminClient()) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY manquante côté serveur : invitations impossibles." }, { status: 503 });
    const body = Body.parse(await readJson(req));
    const admin = createAdminClient();
    const { data: existingMember } = await admin.from("studio_members").select("user_id, status").eq("email", body.email).maybeSingle();
    if (existingMember?.status === "active") return NextResponse.json({ error: "Ce membre fait déjà partie du studio." }, { status: 409 });
    if (body.role === "collaborator" && !existingMember) {
      const { count } = await admin.from("studio_members").select("user_id", { count: "exact", head: true }).eq("role", "collaborator").eq("status", "active");
      if ((count ?? 0) >= serverEnv.maxCollaborators()) {
        return NextResponse.json({ error: `Limite de ${serverEnv.maxCollaborators()} collaborateurs actifs atteinte (MAX_COLLABORATORS).` }, { status: 409 });
      }
    }
    const origin = new URL(req.url).origin;
    const { userId: newId, link, existing } = await inviteOrFind(body.email, origin);
    const { error } = await admin.from("studio_members").upsert({
      user_id: newId, email: body.email, display_name: body.displayName || null, role: body.role, status: "active",
      can_create_projects: body.role === "admin" ? true : body.canCreateProjects, invited_by: userId,
    }, { onConflict: "user_id" });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ link, existing });
  } catch (e) {
    return errorResponse(e);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { getProject } from "@/lib/data";
import { logActivity } from "@/lib/activity";

const Body = z.object({ userId: z.string().uuid(), permission: z.enum(["view", "edit"]).nullable() });

/** Partage d'un projet avec un collaborateur (propriétaire ou administrateur). */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    if (project.owner_id !== session.userId && session.member.role !== "admin") {
      return NextResponse.json({ error: "Seuls le propriétaire du projet et l'administrateur gèrent les accès." }, { status: 403 });
    }
    if (body.userId === project.owner_id) return NextResponse.json({ error: "Le propriétaire a déjà tous les droits." }, { status: 400 });
    const { data: target } = await supabase.from("studio_members").select("user_id, status").eq("user_id", body.userId).maybeSingle();
    if (!target) return NextResponse.json({ error: "Membre introuvable" }, { status: 404 });
    if (body.permission === null) {
      await supabase.from("studio_project_access").delete().eq("project_id", id).eq("user_id", body.userId);
      await logActivity(supabase, session.userId, id, "access.revoked", { userId: body.userId });
    } else {
      const { error } = await supabase.from("studio_project_access").upsert(
        { project_id: id, user_id: body.userId, permission: body.permission, granted_by: session.userId },
        { onConflict: "project_id,user_id" },
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await logActivity(supabase, session.userId, id, "access.updated", { userId: body.userId, permission: body.permission });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

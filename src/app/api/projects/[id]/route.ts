import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { ProjectUpdate } from "@/lib/validation";
import { logActivity } from "@/lib/activity";
import { BUCKET, assertCanEdit, getProject } from "@/lib/data";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    const body = ProjectUpdate.parse(await readJson(req));
    const patch: Record<string, unknown> = { ...body };
    if (body.brief) patch.brief = { ...project.brief, ...body.brief };
    const { error } = await supabase.from("studio_projects").update(patch).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    const changed = Object.keys(body);
    await logActivity(supabase, userId, id, changed.length === 1 && changed[0] === "brief" ? "brief.updated" : "project.updated", { fields: changed, status: body.status });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const session = await apiMember();
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    // Même règle que la RLS : propriétaire ou administrateur, vérifiée AVANT toute suppression de fichier
    if (project.owner_id !== session.userId && session.member.role !== "admin") {
      return NextResponse.json({ error: "Suppression réservée au propriétaire du projet ou à l'administrateur." }, { status: 403 });
    }
    // Supprime d'abord les fichiers du projet (le RLS stockage s'appuie sur le projet existant)
    const { data: assets } = await supabase.from("studio_assets").select("storage_path").eq("project_id", id);
    const paths = (assets ?? []).map((a) => a.storage_path as string);
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
    const { error, count } = await supabase.from("studio_projects").delete({ count: "exact" }).eq("id", id);
    if (error || !count) return NextResponse.json({ error: "Suppression refusée (réservée au propriétaire ou à l'administrateur)." }, { status: 403 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

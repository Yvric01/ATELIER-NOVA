import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit } from "@/lib/data";
import { logActivity } from "@/lib/activity";

type Ctx = { params: Promise<{ id: string; versionId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id, versionId } = await params;
    await apiMember();
    const { label } = z.object({ label: z.string().trim().max(120) }).parse(await readJson(req));
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    await supabase.from("studio_versions").update({ label: label || null }).eq("id", versionId).eq("project_id", id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id, versionId } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    const { error, count } = await supabase.from("studio_versions").delete({ count: "exact" }).eq("id", versionId).eq("project_id", id);
    if (error || !count) return NextResponse.json({ error: error?.message ?? "Version introuvable" }, { status: 400 });
    await logActivity(supabase, userId, id, "version.deleted", { versionId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

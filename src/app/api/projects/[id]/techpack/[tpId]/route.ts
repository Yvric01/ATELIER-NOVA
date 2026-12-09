import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit } from "@/lib/data";
import { TechPackSchema } from "@/lib/ai/schemas";
import { logActivity } from "@/lib/activity";
import { z } from "zod";

type Ctx = { params: Promise<{ id: string; tpId: string }> };

/** Enregistre les corrections du créateur (le contenu reste validé par le schéma). */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id, tpId } = await params;
    const { userId } = await apiMember();
    const { content } = z.object({ content: TechPackSchema }).parse(await readJson(req));
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    const { error } = await supabase.from("studio_techpacks").update({ content }).eq("id", tpId).eq("project_id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await logActivity(supabase, userId, id, "techpack.updated", {});
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id, tpId } = await params;
    await apiMember();
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    await supabase.from("studio_techpacks").delete().eq("id", tpId).eq("project_id", id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

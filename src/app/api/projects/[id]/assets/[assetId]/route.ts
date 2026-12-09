import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { BUCKET, assertCanEdit } from "@/lib/data";
import { logActivity } from "@/lib/activity";

type Ctx = { params: Promise<{ id: string; assetId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id, assetId } = await params;
    await apiMember();
    const { caption } = z.object({ caption: z.string().max(300) }).parse(await readJson(req));
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    await supabase.from("studio_assets").update({ caption }).eq("id", assetId).eq("project_id", id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id, assetId } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    const { data: asset } = await supabase.from("studio_assets").select("storage_path, kind").eq("id", assetId).eq("project_id", id).maybeSingle();
    if (!asset) return NextResponse.json({ error: "Fichier introuvable" }, { status: 404 });
    await supabase.storage.from(BUCKET).remove([asset.storage_path]);
    await supabase.from("studio_assets").delete().eq("id", assetId);
    await logActivity(supabase, userId, id, "asset.deleted", { kind: asset.kind });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

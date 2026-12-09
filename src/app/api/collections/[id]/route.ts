import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };
const Patch = z.object({ name: z.string().trim().min(1).max(120).optional(), description: z.string().max(2000).nullable().optional(), brief: z.string().max(6000).nullable().optional() });

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await apiMember();
    const body = Patch.parse(await readJson(req));
    const supabase = await createClient();
    const { error, count } = await supabase.from("studio_collections").update(body, { count: "exact" }).eq("id", id);
    if (error || !count) return NextResponse.json({ error: "Modification refusée" }, { status: 403 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Supprime la collection ; les projets sont conservés (détachés). */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await apiMember();
    const supabase = await createClient();
    const { error, count } = await supabase.from("studio_collections").delete({ count: "exact" }).eq("id", id);
    if (error || !count) return NextResponse.json({ error: "Suppression refusée" }, { status: 403 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

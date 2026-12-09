import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { MaterialInput } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await apiMember();
    const raw = await readJson<Record<string, unknown>>(req);
    const parsed = MaterialInput.partial().parse(raw) as Record<string, unknown>;
    // Seules les clés réellement envoyées sont modifiées (pas de valeurs par défaut injectées)
    const body = Object.fromEntries(Object.entries(parsed).filter(([k]) => k in raw));
    const supabase = await createClient();
    const { error, count } = await supabase.from("studio_materials").update(body, { count: "exact" }).eq("id", id);
    if (error || !count) return NextResponse.json({ error: error?.message ?? "Modification refusée" }, { status: 403 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await apiMember();
    const supabase = await createClient();
    const { error, count } = await supabase.from("studio_materials").delete({ count: "exact" }).eq("id", id);
    if (error || !count) return NextResponse.json({ error: "Suppression refusée (matière intégrée ou créée par un autre membre)" }, { status: 403 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

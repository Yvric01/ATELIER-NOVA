import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { safeHex } from "@/lib/design/defaults";
import { TEXTURES } from "@/lib/design/spec";
import { MaterialInput } from "@/lib/validation";

/** Ajout d'une matière personnalisée (les données saisies restent sous la responsabilité du créateur). */
export async function POST(req: Request) {
  try {
    const { userId } = await apiMember();
    const body = MaterialInput.parse(await readJson(req));
    const supabase = await createClient();
    const slug = `custom-${body.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}-${crypto.randomUUID().slice(0, 6)}`;
    const { data, error } = await supabase.from("studio_materials").insert({
      ...body, slug, swatch_color: safeHex(body.swatch_color, "#777777"),
      pattern: (TEXTURES as readonly string[]).includes(body.pattern) ? body.pattern : "solid", is_builtin: false, created_by: userId,
    }).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ id: data.id });
  } catch (e) {
    return errorResponse(e);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit, getProject, nextVersionNumber } from "@/lib/data";
import { normalizeSpec } from "@/lib/design/defaults";
import { logActivity } from "@/lib/activity";

const Body = z.object({
  spec: z.unknown(),
  label: z.string().trim().max(120).nullable().optional(),
  conceptId: z.string().uuid().nullable().optional(),
});

/** Enregistre une nouvelle version (instantané immuable de la spec). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    const spec = normalizeSpec(body.spec);
    // Petite boucle en cas d'enregistrements simultanés (contrainte d'unicité du numéro)
    for (let attempt = 0; attempt < 3; attempt++) {
      const n = await nextVersionNumber(supabase, id);
      const { data, error } = await supabase
        .from("studio_versions")
        .insert({ project_id: id, concept_id: body.conceptId ?? null, version_number: n, label: body.label || null, spec, created_by: userId })
        .select("id, version_number")
        .single();
      if (!error) {
        await logActivity(supabase, userId, id, "version.saved", { version: n, label: body.label ?? null });
        return NextResponse.json(data);
      }
      if (error.code !== "23505") return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Conflit d'enregistrement, réessayez." }, { status: 409 });
  } catch (e) {
    return errorResponse(e);
  }
}

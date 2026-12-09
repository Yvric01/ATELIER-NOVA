import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit, getMaterials, getProject } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { generateTechpack } from "@/lib/ai/studio";
import { currentSpec } from "@/lib/current-spec";
import { logActivity } from "@/lib/activity";

export const maxDuration = 300;

/** Génère le dossier technique d'une version (ou de la spec de travail courante). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const { versionId } = z.object({ versionId: z.string().uuid().nullable().optional() }).parse(await readJson(req));
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    const cur = await currentSpec(supabase, project, versionId);
    if (!cur.spec) return NextResponse.json({ error: "Aucun prototype : générez ou créez d'abord un concept." }, { status: 400 });
    await assertQuota(supabase, userId, "text");
    const materials = await getMaterials(supabase);
    const spec = cur.spec;
    const { result } = await runLogged(supabase, { userId, projectId: id, kind: "techpack", input: { versionId: cur.version?.id ?? null } }, () =>
      generateTechpack(project, materials, cur.concept, spec),
    );
    const { data, error } = await supabase.from("studio_techpacks").insert({
      project_id: id, version_id: cur.version?.id ?? null, concept_id: cur.concept?.id ?? null, content: result.data, spec, created_by: userId,
    }).select("id").single();
    if (error) throw new Error(error.message);
    await logActivity(supabase, userId, id, "techpack.generated", { version: cur.version?.version_number ?? null });
    return NextResponse.json({ id: data.id });
  } catch (e) {
    return errorResponse(e);
  }
}

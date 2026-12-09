import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit, getMaterials, getProject, loadReferenceImages } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { generateConcepts } from "@/lib/ai/studio";
import { insertConcept } from "@/lib/concepts";
import { logActivity } from "@/lib/activity";
import { familyOf } from "@/lib/constants";
import type { BriefAnalysis } from "@/lib/ai/schemas";

export const maxDuration = 300;
const Body = z.object({ count: z.number().int().min(2).max(4).default(3) });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const { count } = Body.parse(await readJson(req));
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    if (!project.brief?.text?.trim()) return NextResponse.json({ error: "Rédigez d'abord le brief." }, { status: 400 });
    await assertQuota(supabase, userId, "text");
    const [materials, images, { data: logos }] = await Promise.all([
      getMaterials(supabase),
      loadReferenceImages(supabase, id),
      supabase.from("studio_assets").select("id").eq("project_id", id).eq("kind", "logo"),
    ]);
    const { result, generationId } = await runLogged(supabase, { userId, projectId: id, kind: "concepts", input: { count, brief: project.brief } }, () =>
      generateConcepts(project, materials, images, {
        count,
        analysis: (project.brief?.analysis as BriefAnalysis | undefined) ?? null,
        logoAssetIds: (logos ?? []).map((l) => l.id as string),
      }),
    );
    // Si le projet vise une catégorie produit précise, on l'impose aux concepts.
    const force = familyOf(project.category) ? project.category : undefined;
    const ids: string[] = [];
    for (const c of result.data.concepts.slice(0, 4)) {
      ids.push(await insertConcept(supabase, { projectId: id, userId, generationId, concept: c, forceCategory: force }));
    }
    if (project.status === "idea") await supabase.from("studio_projects").update({ status: "design" }).eq("id", id);
    await logActivity(supabase, userId, id, "concepts.generated", { count: ids.length });
    return NextResponse.json({ ids });
  } catch (e) {
    return errorResponse(e);
  }
}

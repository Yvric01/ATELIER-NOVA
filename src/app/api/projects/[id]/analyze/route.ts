import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/http";
import { assertCanEdit, getMaterials, getProject, loadReferenceImages } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { analyzeBrief } from "@/lib/ai/studio";
import { logActivity } from "@/lib/activity";

export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    if (!project.brief?.text?.trim()) return NextResponse.json({ error: "Rédigez d'abord le brief." }, { status: 400 });
    await assertQuota(supabase, userId, "text");
    const [materials, images] = await Promise.all([getMaterials(supabase), loadReferenceImages(supabase, id)]);
    const { result } = await runLogged(supabase, { userId, projectId: id, kind: "analysis", input: { brief: project.brief, images: images.length } }, () =>
      analyzeBrief(project, materials, images),
    );
    await supabase.from("studio_projects").update({ brief: { ...project.brief, analysis: result.data } }).eq("id", id);
    await logActivity(supabase, userId, id, "brief.analyzed", {});
    return NextResponse.json({ analysis: result.data });
  } catch (e) {
    return errorResponse(e);
  }
}

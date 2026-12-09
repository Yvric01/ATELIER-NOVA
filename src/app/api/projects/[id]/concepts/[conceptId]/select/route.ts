import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/http";
import { assertCanEdit, getConcept, getProject } from "@/lib/data";
import { logActivity } from "@/lib/activity";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string; conceptId: string }> }) {
  try {
    const { id, conceptId } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    const concept = await getConcept(supabase, id, conceptId);
    await supabase.from("studio_concepts").update({ is_selected: false }).eq("project_id", id).neq("id", conceptId);
    await supabase.from("studio_concepts").update({ is_selected: true }).eq("id", conceptId);
    await supabase.from("studio_projects").update({
      selected_concept_id: conceptId,
      status: ["idea", "design"].includes(project.status) ? "prototype" : project.status,
    }).eq("id", id);
    await logActivity(supabase, userId, id, "concept.selected", { conceptId, title: concept.title });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string; conceptId: string }> }) {
  try {
    const { id, conceptId } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    const { error } = await supabase.from("studio_concepts").delete().eq("id", conceptId).eq("project_id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await supabase.from("studio_projects").update({ selected_concept_id: null }).eq("id", id).eq("selected_concept_id", conceptId);
    await logActivity(supabase, userId, id, "concept.deleted", { conceptId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

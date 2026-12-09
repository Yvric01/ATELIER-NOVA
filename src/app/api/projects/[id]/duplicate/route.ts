import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/http";
import { getProject } from "@/lib/data";
import { logActivity } from "@/lib/activity";
import type { Concept, Version } from "@/lib/types";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    const src = await getProject(supabase, id);
    const { data: copy, error } = await supabase
      .from("studio_projects")
      .insert({
        owner_id: userId, name: `${src.name} (copie)`, description: src.description, category: src.category,
        season: src.season, status: src.status, brief: src.brief, collection_id: src.collection_id,
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: "Duplication refusée : " + error.message }, { status: 403 });

    const { data: concepts } = await supabase.from("studio_concepts").select("*").eq("project_id", id).order("created_at");
    const idMap = new Map<string, string>();
    for (const c of (concepts ?? []) as Concept[]) {
      const { data: nc } = await supabase
        .from("studio_concepts")
        .insert({
          project_id: copy.id, title: c.title, tagline: c.tagline, description: c.description, rationale: c.rationale,
          palette: c.palette, construction: c.construction, materials: c.materials, spec: c.spec,
          is_selected: c.is_selected, variant_label: c.variant_label, created_by: userId,
        })
        .select("id")
        .single();
      if (nc) idMap.set(c.id, nc.id);
    }
    const selected = src.selected_concept_id ? idMap.get(src.selected_concept_id) : undefined;
    if (selected) await supabase.from("studio_projects").update({ selected_concept_id: selected }).eq("id", copy.id);
    const { data: last } = await supabase.from("studio_versions").select("*").eq("project_id", id).order("version_number", { ascending: false }).limit(1).maybeSingle<Version>();
    if (last) {
      await supabase.from("studio_versions").insert({
        project_id: copy.id, concept_id: last.concept_id ? idMap.get(last.concept_id) ?? null : null,
        version_number: 1, label: `Copie de v${last.version_number}`, spec: last.spec, created_by: userId,
      });
    }
    await logActivity(supabase, userId, copy.id, "project.duplicated", { from: id });
    return NextResponse.json({ id: copy.id });
  } catch (e) {
    return errorResponse(e);
  }
}

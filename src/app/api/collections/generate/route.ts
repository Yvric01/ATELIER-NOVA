import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { getMaterials } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { generateCollection } from "@/lib/ai/studio";
import { insertConcept } from "@/lib/concepts";
import { logActivity } from "@/lib/activity";
import { CATEGORY_IDS, type CategoryId } from "@/lib/design/spec";
import { SEASONS } from "@/lib/constants";
import { safeHex } from "@/lib/design/defaults";

export const maxDuration = 300;
const Body = z.object({
  name: z.string().max(120).default(""),
  brief: z.string().trim().min(10).max(6000),
  season: z.enum(SEASONS.map((s) => s.id) as [string, ...string[]]),
  products: z.array(z.enum(CATEGORY_IDS)).min(2).max(8),
});

/** Génère une collection complète : identité commune + un projet et un concept par produit. */
export async function POST(req: Request) {
  try {
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    await assertQuota(supabase, userId, "text");
    const materials = await getMaterials(supabase);
    const { result, generationId } = await runLogged(supabase, { userId, kind: "collection", input: body }, () => generateCollection(materials, body));
    const out = result.data;
    const { data: col, error } = await supabase.from("studio_collections").insert({
      owner_id: userId, name: (body.name || out.name).slice(0, 120), season: body.season, description: out.story.slice(0, 2000), brief: body.brief,
      identity: { story: out.story, palette: out.palette.map((p) => ({ ...p, hex: safeHex(p.hex, "#777777") })), materials: out.materials, designLanguage: out.designLanguage },
    }).select("id").single();
    if (error) return NextResponse.json({ error: "Création refusée : " + error.message }, { status: 403 });

    for (const [i, p] of out.products.slice(0, body.products.length).entries()) {
      const category = (CATEGORY_IDS.includes(p.category as CategoryId) ? p.category : body.products[i]) as CategoryId;
      const { data: proj, error: pErr } = await supabase.from("studio_projects").insert({
        owner_id: userId, name: p.projectName.slice(0, 120), description: p.concept.tagline, category, season: body.season, status: "prototype",
        collection_id: col.id, brief: { text: `${body.brief}\n\nRôle dans la collection : ${p.coherenceNotes}` },
      }).select("id").single();
      if (pErr || !proj) continue;
      const conceptId = await insertConcept(supabase, { projectId: proj.id, userId, generationId, concept: p.concept, forceCategory: category });
      await supabase.from("studio_concepts").update({ is_selected: true }).eq("id", conceptId);
      await supabase.from("studio_projects").update({ selected_concept_id: conceptId }).eq("id", proj.id);
      await logActivity(supabase, userId, proj.id, "concepts.generated", { count: 1, collection: col.id });
    }
    return NextResponse.json({ id: col.id });
  } catch (e) {
    return errorResponse(e);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit, getConcept, getMaterials, getProject } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { generateVariant } from "@/lib/ai/studio";
import { insertConcept } from "@/lib/concepts";
import { logActivity } from "@/lib/activity";
import { normalizeSpec } from "@/lib/design/defaults";
import { VARIANT_DIRECTIONS } from "@/lib/constants";

export const maxDuration = 300;
const Body = z.object({
  direction: z.string().max(40),
  custom: z.string().max(600).nullable().optional(),
  spec: z.unknown().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string; conceptId: string }> }) {
  try {
    const { id, conceptId } = await params;
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    const concept = await getConcept(supabase, id, conceptId);
    await assertQuota(supabase, userId, "text");
    const materials = await getMaterials(supabase);
    const spec = normalizeSpec(body.spec ?? concept.spec);
    const { result, generationId } = await runLogged(supabase, { userId, projectId: id, kind: "variant", input: { conceptId, direction: body.direction, custom: body.custom } }, () =>
      generateVariant(project, materials, concept, spec, body.direction, body.custom ?? null),
    );
    const label = VARIANT_DIRECTIONS.find((d) => d.id === body.direction)?.label ?? (body.custom ? "Variante libre" : body.direction);
    const v = result.data;
    const newId = await insertConcept(supabase, {
      projectId: id, userId, generationId, parentId: conceptId, variantLabel: label, forceCategory: spec.category,
      concept: { ...v.concept, rationale: `${v.concept.rationale}\n\nModifications : ${v.changes.join(" ; ")}\nIdentité conservée : ${v.preserved.join(" ; ")}` },
    });
    await logActivity(supabase, userId, id, "concept.variant", { from: conceptId, direction: label });
    return NextResponse.json({ id: newId });
  } catch (e) {
    return errorResponse(e);
  }
}

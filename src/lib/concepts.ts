import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeSpec } from "@/lib/design/defaults";
import { CATEGORY_IDS, type CategoryId } from "@/lib/design/spec";
import { safeHex } from "@/lib/design/defaults";
import type { AIConcept } from "@/lib/ai/schemas";

/** Persiste un concept produit par l'IA (spec normalisée, couleurs validées). */
export async function insertConcept(
  supabase: SupabaseClient,
  args: { projectId: string; userId: string; generationId: string | null; concept: AIConcept; parentId?: string | null; variantLabel?: string | null; forceCategory?: string },
) {
  const c = args.concept;
  const raw = { ...c.spec } as Record<string, unknown>;
  if (args.forceCategory && CATEGORY_IDS.includes(args.forceCategory as CategoryId)) raw.category = args.forceCategory;
  const spec = normalizeSpec(raw);
  const { data, error } = await supabase
    .from("studio_concepts")
    .insert({
      project_id: args.projectId,
      generation_id: args.generationId,
      parent_concept_id: args.parentId ?? null,
      variant_label: args.variantLabel ?? null,
      title: c.title.slice(0, 160),
      tagline: c.tagline.slice(0, 300),
      description: c.description,
      rationale: c.rationale + (c.sideViewNote ? `\n\nVue de profil : ${c.sideViewNote}` : ""),
      palette: c.palette.map((p) => ({ ...p, hex: safeHex(p.hex, "#777777") })),
      construction: c.constructionDetails,
      materials: c.materials,
      spec,
      created_by: args.userId,
    })
    .select("id")
    .single();
  if (error) throw new Error("Enregistrement du concept impossible : " + error.message);
  return data.id as string;
}

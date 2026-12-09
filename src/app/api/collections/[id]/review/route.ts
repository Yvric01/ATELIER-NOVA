import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/http";
import { getMaterials } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { reviewCollection } from "@/lib/ai/studio";
import { coverSpecs } from "@/lib/covers";

export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    const { data: col } = await supabase.from("studio_collections").select("*").eq("id", id).maybeSingle();
    if (!col) return NextResponse.json({ error: "Collection introuvable" }, { status: 404 });
    const { data: projects } = await supabase.from("studio_projects").select("id, name, category, description").eq("collection_id", id).eq("is_archived", false);
    if (!projects?.length) return NextResponse.json({ error: "La collection ne contient aucun produit" }, { status: 400 });
    await assertQuota(supabase, userId, "text");
    const [materials, specs] = await Promise.all([getMaterials(supabase), coverSpecs(supabase, projects.map((p) => p.id))]);
    const { result } = await runLogged(supabase, { userId, collectionId: id, kind: "collection_review", input: { products: projects.length } }, () =>
      reviewCollection(materials, col, projects.map((p) => ({ name: p.name, category: p.category, description: p.description, spec: specs[p.id] ?? null }))),
    );
    await supabase.from("studio_collections").update({ identity: { ...(col.identity ?? {}), lastReview: { ...result.data, at: new Date().toISOString() } } }).eq("id", id);
    return NextResponse.json(result.data);
  } catch (e) {
    return errorResponse(e);
  }
}

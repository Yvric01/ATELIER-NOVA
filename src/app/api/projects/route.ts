import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { ProjectCreate } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

export async function POST(req: Request) {
  try {
    const { userId } = await apiMember();
    const body = ProjectCreate.parse(await readJson(req));
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("studio_projects")
      .insert({
        owner_id: userId,
        name: body.name,
        description: body.description || null,
        category: body.category,
        season: body.season,
        status: body.status,
        collection_id: body.collectionId ?? null,
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: "Création refusée : " + error.message }, { status: 403 });
    await logActivity(supabase, userId, data.id, "project.created", { name: body.name });
    return NextResponse.json({ id: data.id });
  } catch (e) {
    return errorResponse(e);
  }
}

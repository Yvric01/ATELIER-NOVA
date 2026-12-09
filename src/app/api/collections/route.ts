import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { SEASONS } from "@/lib/constants";

const Body = z.object({
  name: z.string().trim().min(1).max(120),
  season: z.enum(SEASONS.map((s) => s.id) as [string, ...string[]]),
  description: z.string().max(2000).nullable().optional(),
  brief: z.string().max(6000).nullable().optional(),
});

/** Création manuelle d'une collection (sans IA). */
export async function POST(req: Request) {
  try {
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    const { data, error } = await supabase.from("studio_collections").insert({ ...body, owner_id: userId }).select("id").single();
    if (error) return NextResponse.json({ error: "Création refusée : " + error.message }, { status: 403 });
    return NextResponse.json({ id: data.id });
  } catch (e) {
    return errorResponse(e);
  }
}

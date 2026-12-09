import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { getMaterials } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { recommendMaterials } from "@/lib/ai/studio";

export const maxDuration = 300;
const Body = z.object({
  product: z.string().trim().min(2).max(600), usage: z.string().max(600).default(""),
  season: z.string().max(20).default("permanent"), constraints: z.string().max(600).default(""),
});

export async function POST(req: Request) {
  try {
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    await assertQuota(supabase, userId, "text");
    const materials = await getMaterials(supabase);
    const { result } = await runLogged(supabase, { userId, kind: "materials", input: body }, () => recommendMaterials(materials, body));
    return NextResponse.json(result.data);
  } catch (e) {
    return errorResponse(e);
  }
}

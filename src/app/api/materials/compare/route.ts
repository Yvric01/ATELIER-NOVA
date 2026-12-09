import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { getMaterials } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { compareMaterials } from "@/lib/ai/studio";

export const maxDuration = 300;
const Body = z.object({ ids: z.array(z.string().uuid()).min(2).max(4), context: z.string().max(600).default("") });

export async function POST(req: Request) {
  try {
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    await assertQuota(supabase, userId, "text");
    const all = await getMaterials(supabase);
    const selected = all.filter((m) => body.ids.includes(m.id));
    if (selected.length < 2) return NextResponse.json({ error: "Sélectionnez au moins deux matières" }, { status: 400 });
    const { result } = await runLogged(supabase, { userId, kind: "materials", input: body }, () => compareMaterials(all, selected, body.context));
    return NextResponse.json(result.data);
  } catch (e) {
    return errorResponse(e);
  }
}

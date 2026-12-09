import { NextResponse } from "next/server";
import { z } from "zod";
import { apiAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";

const Body = z.object({
  role: z.enum(["admin", "collaborator"]).optional(),
  status: z.enum(["active", "revoked"]).optional(),
  can_create_projects: z.boolean().optional(),
  display_name: z.string().trim().max(80).nullable().optional(),
});

/** Rôle, révocation / réactivation, droit de création (administrateur uniquement, RLS en plus). */
export async function PATCH(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const me = await apiAdmin();
    const body = Body.parse(await readJson(req));
    if (userId === me.userId && (body.role === "collaborator" || body.status === "revoked")) {
      return NextResponse.json({ error: "Vous ne pouvez pas retirer vos propres droits d'administrateur." }, { status: 400 });
    }
    const supabase = await createClient();
    const { error, count } = await supabase.from("studio_members").update(body, { count: "exact" }).eq("user_id", userId);
    if (error || !count) return NextResponse.json({ error: error?.message ?? "Membre introuvable" }, { status: 400 });
    // La révocation est immédiate : toutes les politiques RLS exigent un membre actif.
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

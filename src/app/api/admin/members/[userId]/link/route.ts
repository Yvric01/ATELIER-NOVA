import { NextResponse } from "next/server";
import { apiAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/http";
import { hasAdminClient } from "@/lib/supabase/admin";
import { recoveryLink } from "@/lib/admin-links";

/** Lien de (ré)initialisation du mot de passe, à transmettre manuellement. */
export async function POST(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    await apiAdmin();
    if (!hasAdminClient()) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY manquante côté serveur." }, { status: 503 });
    const supabase = await createClient();
    const { data: m } = await supabase.from("studio_members").select("email, status").eq("user_id", userId).maybeSingle();
    if (!m) return NextResponse.json({ error: "Membre introuvable" }, { status: 404 });
    if (m.status !== "active") return NextResponse.json({ error: "Réactivez d'abord ce membre." }, { status: 400 });
    return NextResponse.json({ link: await recoveryLink(m.email as string, new URL(req.url).origin) });
  } catch (e) {
    return errorResponse(e);
  }
}

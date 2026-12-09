import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit, nextVersionNumber } from "@/lib/data";
import { normalizeSpec } from "@/lib/design/defaults";
import { logActivity } from "@/lib/activity";

/** Applique la proposition d'un message du styliste en créant une nouvelle version. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const { messageId } = z.object({ messageId: z.string().uuid() }).parse(await readJson(req));
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    const { data: msg } = await supabase.from("studio_messages").select("*").eq("id", messageId).eq("project_id", id).maybeSingle();
    const meta = (msg?.meta ?? {}) as { proposedSpec?: unknown; changeSummary?: string; baseConceptId?: string | null; appliedVersionId?: string };
    if (!msg || !meta.proposedSpec) return NextResponse.json({ error: "Aucune proposition à appliquer" }, { status: 400 });
    if (meta.appliedVersionId) return NextResponse.json({ id: meta.appliedVersionId });
    const n = await nextVersionNumber(supabase, id);
    const { data: v, error } = await supabase.from("studio_versions").insert({
      project_id: id, concept_id: meta.baseConceptId ?? null, version_number: n,
      label: `Styliste : ${(meta.changeSummary || "proposition").slice(0, 100)}`, spec: normalizeSpec(meta.proposedSpec), created_by: userId,
    }).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await supabase.from("studio_messages").update({ meta: { ...meta, appliedVersionId: v.id } }).eq("id", messageId);
    await logActivity(supabase, userId, id, "stylist.applied", { version: n });
    return NextResponse.json({ id: v.id });
  } catch (e) {
    return errorResponse(e);
  }
}

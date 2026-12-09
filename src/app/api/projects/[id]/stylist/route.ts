import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit, getMaterials, getProject } from "@/lib/data";
import { assertQuota } from "@/lib/ai/usage";
import { runLogged } from "@/lib/ai/run";
import { stylistReply } from "@/lib/ai/studio";
import { currentSpec } from "@/lib/current-spec";
import { normalizeSpec } from "@/lib/design/defaults";
import { logActivity } from "@/lib/activity";

export const maxDuration = 300;
const Body = z.object({ message: z.string().trim().min(1).max(4000), versionId: z.string().uuid().nullable().optional() });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    const project = await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    await assertQuota(supabase, userId, "text");
    const [{ data: history }, materials, cur] = await Promise.all([
      supabase.from("studio_messages").select("role, content").eq("project_id", id).order("created_at", { ascending: false }).limit(16),
      getMaterials(supabase),
      currentSpec(supabase, project, body.versionId),
    ]);
    const hist = ((history ?? []) as { role: "user" | "assistant"; content: string }[]).reverse();
    const summary = cur.concept ? `« ${cur.concept.title} » — ${cur.concept.tagline ?? ""}. ${cur.concept.description ?? ""}${cur.version ? ` (version ${cur.version.version_number} en cours)` : ""}` : null;

    const { data: userMsg } = await supabase.from("studio_messages")
      .insert({ project_id: id, role: "user", content: body.message, meta: { versionId: cur.version?.id ?? null }, created_by: userId })
      .select("id").single();
    let result;
    try {
      ({ result } = await runLogged(supabase, { userId, projectId: id, kind: "stylist", input: { message: body.message } }, () =>
        stylistReply(project, materials, cur.spec, summary, hist, body.message),
      ));
    } catch (e) {
      if (userMsg?.id) await supabase.from("studio_messages").delete().eq("id", userMsg.id);
      throw e;
    }
    const r = result.data;
    const proposed = r.proposedSpec ? normalizeSpec(r.proposedSpec) : null;
    const { data: msg, error } = await supabase.from("studio_messages").insert({
      project_id: id, role: "assistant", content: r.reply, created_by: userId,
      meta: { warnings: r.warnings, proposedSpec: proposed, changeSummary: r.changeSummary, baseVersionId: cur.version?.id ?? null, baseConceptId: cur.concept?.id ?? null },
    }).select("*").single();
    if (error) throw new Error(error.message);
    await logActivity(supabase, userId, id, "stylist.message", {});
    return NextResponse.json({ userMessageId: userMsg?.id, message: msg });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await apiMember();
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    await supabase.from("studio_messages").delete().eq("project_id", id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

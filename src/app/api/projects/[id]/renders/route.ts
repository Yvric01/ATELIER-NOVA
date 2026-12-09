import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { BUCKET, assertCanEdit, getProject } from "@/lib/data";
import { assertQuota, recordGeneration } from "@/lib/ai/usage";
import { generateImage } from "@/lib/ai/images";
import { buildRenderPrompt } from "@/lib/ai/render-prompt";
import { normalizeSpec } from "@/lib/design/defaults";
import { logActivity } from "@/lib/activity";

export const maxDuration = 300;
const Body = z.object({
  reference: z.string().max(6_000_000),
  view: z.enum(["front", "back"]),
  style: z.string().max(20),
  notes: z.string().max(600).nullable().optional(),
  spec: z.unknown(),
  versionId: z.string().uuid().nullable().optional(),
  conceptId: z.string().uuid().nullable().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    const supabase = await createClient();
    await getProject(supabase, id);
    await assertCanEdit(supabase, id);
    await assertQuota(supabase, userId, "image");
    const m = body.reference.match(/^data:(image\/png|image\/jpeg);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return NextResponse.json({ error: "Image de référence invalide" }, { status: 400 });
    const spec = normalizeSpec(body.spec);
    const prompt = buildRenderPrompt(spec, body.view, body.style, body.notes ?? null);
    let img;
    try {
      img = await generateImage({ prompt, reference: { base64: m[2], mimeType: m[1] }, aspect: "3:4" });
    } catch (e) {
      await recordGeneration(supabase, { userId, projectId: id, kind: "render", provider: "image", status: "failed", input: { view: body.view, style: body.style }, error: (e as Error).message.slice(0, 500) });
      throw e;
    }
    const ext = img.mimeType.includes("jpeg") ? "jpg" : img.mimeType.includes("webp") ? "webp" : "png";
    const path = `${id}/render/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, Buffer.from(img.base64, "base64"), { contentType: img.mimeType });
    if (upErr) return NextResponse.json({ error: "Stockage du rendu impossible : " + upErr.message }, { status: 500 });
    const genId = await recordGeneration(supabase, {
      userId, projectId: id, kind: "render", provider: img.provider, model: img.model, input: { view: body.view, style: body.style, notes: body.notes }, output: { path },
    });
    await supabase.from("studio_assets").insert({
      project_id: id, kind: "render", storage_path: path, mime_type: img.mimeType,
      caption: `Rendu IA — ${body.view === "front" ? "face" : "dos"}`, concept_id: body.conceptId ?? null, version_id: body.versionId ?? null,
      meta: { view: body.view, style: body.style, provider: img.provider, model: img.model, generationId: genId, prompt }, created_by: userId,
    });
    await logActivity(supabase, userId, id, "render.generated", { view: body.view, provider: img.provider });
    const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
    return NextResponse.json({ url: signed?.signedUrl ?? null });
  } catch (e) {
    return errorResponse(e);
  }
}

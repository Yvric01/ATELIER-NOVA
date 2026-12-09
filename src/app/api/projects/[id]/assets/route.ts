import { NextResponse } from "next/server";
import { z } from "zod";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, readJson } from "@/lib/http";
import { assertCanEdit } from "@/lib/data";
import { logActivity } from "@/lib/activity";

const Body = z.object({
  kind: z.enum(["inspiration", "sketch", "photo", "logo", "render", "export"]),
  path: z.string().max(300),
  mime: z.string().max(100),
  caption: z.string().max(300).nullable().optional(),
  conceptId: z.string().uuid().nullable().optional(),
  versionId: z.string().uuid().nullable().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

/**
 * Enregistre un fichier déjà téléversé par le navigateur dans le bucket privé
 * (le téléversement direct évite la limite de taille des fonctions serveur ;
 * le RLS du stockage garantit que seul un éditeur du projet peut écrire).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const body = Body.parse(await readJson(req));
    if (!body.path.startsWith(`${id}/`) || body.path.includes("..")) return NextResponse.json({ error: "Chemin de fichier invalide" }, { status: 400 });
    const supabase = await createClient();
    await assertCanEdit(supabase, id);
    const { data, error } = await supabase
      .from("studio_assets")
      .insert({
        project_id: id, kind: body.kind, storage_path: body.path, mime_type: body.mime, caption: body.caption ?? null,
        concept_id: body.conceptId ?? null, version_id: body.versionId ?? null, meta: body.meta ?? {}, created_by: userId,
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await logActivity(supabase, userId, id, "asset.added", { kind: body.kind });
    return NextResponse.json({ id: data.id });
  } catch (e) {
    return errorResponse(e);
  }
}

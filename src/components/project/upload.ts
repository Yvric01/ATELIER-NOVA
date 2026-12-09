"use client";
import { createClient } from "@/lib/supabase/client";
import { api } from "@/components/ui";

const MAX = 15 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "application/pdf": "pdf" };

/** Téléverse un fichier dans le bucket privé du projet puis l'enregistre. */
export async function uploadAsset(
  projectId: string,
  file: Blob,
  kind: "inspiration" | "sketch" | "photo" | "logo" | "render" | "export",
  extra: { caption?: string | null; conceptId?: string | null; versionId?: string | null; meta?: Record<string, unknown> } = {},
) {
  const mime = file.type || "application/octet-stream";
  if (!EXT[mime]) throw new Error("Format non pris en charge (JPEG, PNG, WebP, GIF, SVG ou PDF).");
  if (file.size > MAX) throw new Error("Fichier trop lourd (15 Mo maximum).");
  const path = `${projectId}/${kind}/${crypto.randomUUID()}.${EXT[mime]}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("studio").upload(path, file, { contentType: mime, upsert: false });
  if (error) throw new Error("Téléversement refusé : " + error.message);
  try {
    return await api<{ id: string }>(`/api/projects/${projectId}/assets`, { body: { kind, path, mime, ...extra } });
  } catch (e) {
    await supabase.storage.from("studio").remove([path]);
    throw e;
  }
}

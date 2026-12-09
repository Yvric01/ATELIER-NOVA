import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type Anthropic from "@anthropic-ai/sdk";
import { HttpError } from "@/lib/auth";
import { imageBlock } from "@/lib/ai/anthropic";
import type { Asset, Concept, Material, Project } from "@/lib/types";

export const BUCKET = "studio";

export async function getProject(supabase: SupabaseClient, id: string): Promise<Project> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Projet introuvable");
  const { data } = await supabase.from("studio_projects").select("*").eq("id", id).maybeSingle<Project>();
  if (!data) throw new HttpError(404, "Projet introuvable ou accès refusé");
  return data;
}

export async function canEdit(supabase: SupabaseClient, projectId: string): Promise<boolean> {
  const { data } = await supabase.rpc("studio_can_edit", { p_project: projectId });
  return data === true;
}

export async function assertCanEdit(supabase: SupabaseClient, projectId: string) {
  if (!(await canEdit(supabase, projectId))) throw new HttpError(403, "Vous n'avez pas le droit de modifier ce projet");
}

export async function getMaterials(supabase: SupabaseClient): Promise<Material[]> {
  const { data } = await supabase.from("studio_materials").select("*").order("category").order("name");
  return (data ?? []) as Material[];
}

export async function getConcept(supabase: SupabaseClient, projectId: string, conceptId: string): Promise<Concept> {
  const { data } = await supabase.from("studio_concepts").select("*").eq("id", conceptId).eq("project_id", projectId).maybeSingle<Concept>();
  if (!data) throw new HttpError(404, "Concept introuvable");
  return data;
}

const AI_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];

/** Télécharge les images de référence d'un projet pour les transmettre à Claude (vision). */
export async function loadReferenceImages(
  supabase: SupabaseClient,
  projectId: string,
  limit = 6,
): Promise<{ block: Anthropic.Beta.BetaContentBlockParam; label: string }[]> {
  const { data } = await supabase
    .from("studio_assets")
    .select("*")
    .eq("project_id", projectId)
    .in("kind", ["inspiration", "sketch", "photo"])
    .order("created_at", { ascending: false })
    .limit(limit);
  const out: { block: Anthropic.Beta.BetaContentBlockParam; label: string }[] = [];
  for (const a of (data ?? []) as Asset[]) {
    if (!AI_IMAGE_TYPES.includes(a.mime_type ?? "")) continue;
    const { data: blob } = await supabase.storage.from(BUCKET).download(a.storage_path);
    if (!blob || blob.size > 4.5 * 1024 * 1024) continue;
    const b64 = Buffer.from(await blob.arrayBuffer()).toString("base64");
    const kindLabel = a.kind === "sketch" ? "croquis du créateur" : a.kind === "photo" ? "photographie de référence" : "image d'inspiration";
    out.push({ block: imageBlock(b64, a.mime_type!), label: `${kindLabel}${a.caption ? ` : ${a.caption}` : ""}` });
  }
  return out;
}

export async function signedUrls(supabase: SupabaseClient, paths: string[], expiresIn = 3600): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return {};
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(unique, expiresIn);
  const map: Record<string, string> = {};
  for (const d of data ?? []) if (d.signedUrl && d.path) map[d.path] = d.signedUrl;
  return map;
}

export async function nextVersionNumber(supabase: SupabaseClient, projectId: string) {
  const { data } = await supabase
    .from("studio_versions")
    .select("version_number")
    .eq("project_id", projectId)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle<{ version_number: number }>();
  return (data?.version_number ?? 0) + 1;
}

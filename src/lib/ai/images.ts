import "server-only";
import { serverEnv } from "@/lib/env";
import { HttpError } from "@/lib/auth";

/**
 * Génération d'images de présentation (rendus photo-réalistes) à partir du
 * dessin à plat du studio utilisé comme référence de structure.
 *
 * Fournisseurs interchangeables (variable IMAGE_PROVIDER) :
 *  - gemini : API Gemini (modèle d'image, entrée image + texte → image)
 *  - openai : API Images d'OpenAI (endpoint /v1/images/edits)
 * Les clés restent côté serveur.
 */
export interface ImageRequest {
  prompt: string;
  reference?: { base64: string; mimeType: string } | null;
  aspect?: "3:4" | "1:1";
}
export interface ImageResult {
  base64: string;
  mimeType: string;
  provider: string;
  model: string;
}

export function imageProviderStatus() {
  const provider = serverEnv.imageProvider();
  const configured = provider === "openai" ? Boolean(serverEnv.openaiKey()) : Boolean(serverEnv.geminiKey());
  return {
    provider,
    configured,
    model: provider === "openai" ? serverEnv.openaiImageModel() : serverEnv.geminiImageModel(),
  };
}

export async function generateImage(req: ImageRequest): Promise<ImageResult> {
  const status = imageProviderStatus();
  if (!status.configured) {
    throw new HttpError(
      503,
      `Génération d'images non configurée : ajoutez ${status.provider === "openai" ? "OPENAI_API_KEY" : "GEMINI_API_KEY"} (fournisseur ${status.provider}).`,
    );
  }
  return status.provider === "openai" ? openaiImage(req) : geminiImage(req);
}

async function geminiImage(req: ImageRequest): Promise<ImageResult> {
  const model = serverEnv.geminiImageModel();
  const parts: Record<string, unknown>[] = [];
  if (req.reference) parts.push({ inline_data: { mime_type: req.reference.mimeType, data: req.reference.base64 } });
  parts.push({ text: req.prompt });
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": serverEnv.geminiKey()! },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { responseModalities: ["IMAGE", "TEXT"], imageConfig: { aspectRatio: req.aspect ?? "3:4" } },
    }),
    signal: AbortSignal.timeout(180_000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType: string }; inline_data?: { data: string; mime_type: string } }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  if (!res.ok) throw new HttpError(502, `Gemini : ${json.error?.message ?? res.statusText}`);
  if (json.promptFeedback?.blockReason) throw new HttpError(422, `Gemini a bloqué la demande (${json.promptFeedback.blockReason}).`);
  for (const p of json.candidates?.[0]?.content?.parts ?? []) {
    const d = p.inlineData ?? (p.inline_data ? { data: p.inline_data.data, mimeType: p.inline_data.mime_type } : null);
    if (d?.data) return { base64: d.data, mimeType: d.mimeType || "image/png", provider: "gemini", model };
  }
  throw new HttpError(502, `Gemini n'a renvoyé aucune image (${json.candidates?.[0]?.finishReason ?? "raison inconnue"}).`);
}

async function openaiImage(req: ImageRequest): Promise<ImageResult> {
  const model = serverEnv.openaiImageModel();
  const size = req.aspect === "1:1" ? "1024x1024" : "1024x1536";
  let res: Response;
  if (req.reference) {
    const form = new FormData();
    form.append("model", model);
    form.append("prompt", req.prompt);
    form.append("size", size);
    form.append("image[]", new Blob([Buffer.from(req.reference.base64, "base64")], { type: req.reference.mimeType }), "reference.png");
    res = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { authorization: `Bearer ${serverEnv.openaiKey()}` },
      body: form,
      signal: AbortSignal.timeout(180_000),
    });
  } else {
    res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { authorization: `Bearer ${serverEnv.openaiKey()}`, "content-type": "application/json" },
      body: JSON.stringify({ model, prompt: req.prompt, size }),
      signal: AbortSignal.timeout(180_000),
    });
  }
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string }; data?: { b64_json?: string }[] };
  if (!res.ok) throw new HttpError(502, `OpenAI : ${json.error?.message ?? res.statusText}`);
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new HttpError(502, "OpenAI n'a renvoyé aucune image.");
  return { base64: b64, mimeType: "image/png", provider: "openai", model };
}

/**
 * Accès centralisé aux variables d'environnement.
 * Les variables NEXT_PUBLIC_* sont visibles côté navigateur (URL et clé anon
 * Supabase : publiques par conception, la sécurité repose sur la RLS).
 * Toutes les autres sont strictement serveur.
 */
import "server-only";

function optional(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

export const serverEnv = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  serviceRoleKey: () => optional("SUPABASE_SERVICE_ROLE_KEY"),
  anthropicKey: () => optional("ANTHROPIC_API_KEY"),
  anthropicModel: () => optional("ANTHROPIC_MODEL") ?? "claude-opus-5-5",
  imageProvider: () => (optional("IMAGE_PROVIDER") ?? "gemini") as "gemini" | "openai",
  geminiKey: () => optional("GEMINI_API_KEY"),
  geminiTextModel: () => optional("GEMINI_TEXT_MODEL") ?? "gemini-flash-latest",
  /**
   * Fournisseur des fonctions IA texte/vision. TEXT_PROVIDER force le choix ;
   * sinon Claude si sa clé est présente, puis Gemini (offre gratuite possible).
   */
  textProvider: (): "anthropic" | "gemini" | "none" => {
    const forced = optional("TEXT_PROVIDER")?.toLowerCase();
    if (forced === "gemini") return optional("GEMINI_API_KEY") ? "gemini" : "none";
    if (forced === "anthropic") return optional("ANTHROPIC_API_KEY") ? "anthropic" : "none";
    if (optional("ANTHROPIC_API_KEY")) return "anthropic";
    if (optional("GEMINI_API_KEY")) return "gemini";
    return "none";
  },
  geminiImageModel: () => optional("GEMINI_IMAGE_MODEL") ?? "gemini-2.5-flash-image",
  openaiKey: () => optional("OPENAI_API_KEY"),
  openaiImageModel: () => optional("OPENAI_IMAGE_MODEL") ?? "gpt-image-1",
  ownerEmail: () => optional("STUDIO_OWNER_EMAIL")?.toLowerCase(),
  dailyAiLimit: () => Number(optional("AI_DAILY_LIMIT") ?? "60"),
  dailyImageLimit: () => Number(optional("IMAGE_DAILY_LIMIT") ?? "30"),
  siteUrl: () => optional("NEXT_PUBLIC_SITE_URL"),
  maxCollaborators: () => Number(optional("MAX_COLLABORATORS") ?? "3"),
};

function required(name: string): string {
  const v = optional(name);
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

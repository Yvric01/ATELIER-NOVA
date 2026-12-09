import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { HttpError } from "@/lib/auth";

/** Construit un lien /auth/confirm à partir d'un jeton généré par l'API d'administration Supabase. */
export function confirmUrl(origin: string, hashedToken: string, type: "invite" | "recovery" | "magiclink") {
  const base = serverEnv.siteUrl() ?? origin;
  return `${base.replace(/\/$/, "")}/auth/confirm?token_hash=${encodeURIComponent(hashedToken)}&type=${type}`;
}

/**
 * Invite un compte. Le projet Supabase pouvant être partagé avec une autre
 * application, un compte peut déjà exister : on récupère alors son identifiant
 * sans modifier son mot de passe (il se connectera avec ses identifiants actuels).
 */
export async function inviteOrFind(email: string, origin: string): Promise<{ userId: string; link: string | null; existing: boolean }> {
  const admin = createAdminClient();
  const inv = await admin.auth.admin.generateLink({ type: "invite", email });
  if (!inv.error && inv.data.user) {
    return { userId: inv.data.user.id, link: confirmUrl(origin, inv.data.properties.hashed_token, "invite"), existing: false };
  }
  const msg = inv.error?.message ?? "";
  if (!/already|registered|exists/i.test(msg)) throw new HttpError(400, "Invitation impossible : " + msg);
  // Compte existant : un lien magique (non envoyé, non utilisé) donne son identifiant
  const ml = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (ml.error || !ml.data.user) throw new HttpError(400, "Compte existant introuvable : " + (ml.error?.message ?? ""));
  return { userId: ml.data.user.id, link: null, existing: true };
}

export async function recoveryLink(email: string, origin: string) {
  const admin = createAdminClient();
  const r = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (r.error) throw new HttpError(400, "Génération du lien impossible : " + r.error.message);
  return confirmUrl(origin, r.data.properties.hashed_token, "recovery");
}

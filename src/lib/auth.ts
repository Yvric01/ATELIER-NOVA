import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import type { Member } from "@/lib/types";

export interface Session {
  userId: string;
  email: string;
  member: Member | null;
}

/**
 * Lit l'utilisateur et sa fiche membre. Si STUDIO_OWNER_EMAIL est défini et
 * qu'aucun administrateur n'existe encore, la première connexion de ce compte
 * l'enregistre comme administrateur principal (amorçage).
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: member } = await supabase
    .from("studio_members")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle<Member>();

  if (!member && user.email && user.email.toLowerCase() === serverEnv.ownerEmail() && hasAdminClient()) {
    const admin = createAdminClient();
    const { count } = await admin
      .from("studio_members")
      .select("user_id", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) === 0) {
      const { data: created } = await admin
        .from("studio_members")
        .insert({ user_id: user.id, email: user.email, role: "admin", status: "active" })
        .select("*")
        .single<Member>();
      if (created) return { userId: user.id, email: user.email, member: created };
    }
  }
  return { userId: user.id, email: user.email ?? "", member: member ?? null };
});

/** Exige un membre actif du studio (pages). */
export async function requireMember() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.member || session.member.status !== "active") redirect("/no-access");
  return session as Session & { member: Member };
}

export async function requireAdmin() {
  const session = await requireMember();
  if (session.member.role !== "admin") redirect("/");
  return session;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Variante pour les routes API : lève une HttpError au lieu de rediriger. */
export async function apiMember() {
  const session = await getSession();
  if (!session) throw new HttpError(401, "Non authentifié");
  if (!session.member || session.member.status !== "active") throw new HttpError(403, "Accès au studio refusé");
  return session as Session & { member: Member };
}

export async function apiAdmin() {
  const s = await apiMember();
  if (s.member.role !== "admin") throw new HttpError(403, "Réservé à l'administrateur");
  return s;
}

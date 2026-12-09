import "server-only";
import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";

/**
 * Client « service role » : contourne la RLS. Réservé aux opérations
 * d'administration explicitement vérifiées en amont (invitations, révocations,
 * amorçage de l'administrateur). Jamais exposé au navigateur.
 */
export function createAdminClient() {
  const key = serverEnv.serviceRoleKey();
  if (!key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY n'est pas configurée : la gestion des utilisateurs est indisponible.",
    );
  }
  return createClient(serverEnv.supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function hasAdminClient() {
  return Boolean(serverEnv.serviceRoleKey());
}

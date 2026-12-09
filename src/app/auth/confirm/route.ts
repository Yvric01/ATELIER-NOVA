import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Lien d'invitation / de réinitialisation généré par l'administrateur :
 * /auth/confirm?token_hash=…&type=invite|recovery
 * Vérifie le jeton, ouvre la session, puis demande un mot de passe.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const dest = url.clone();
  dest.search = "";
  if (tokenHash && type && ["invite", "recovery", "magiclink", "email"].includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      dest.pathname = "/auth/set-password";
      return NextResponse.redirect(dest);
    }
  }
  dest.pathname = "/login";
  dest.searchParams.set("error", "Lien invalide ou expiré. Demandez un nouveau lien à l'administrateur.");
  return NextResponse.redirect(dest);
}

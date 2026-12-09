import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { SetPasswordForm } from "./form";
import { Monogram } from "@/components/brand";

export const metadata = { title: "Définir le mot de passe" };

export default async function SetPasswordPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <Monogram className="mb-8 text-accent" />
        <h1 className="font-display text-4xl">Bienvenue</h1>
        <p className="mb-8 mt-2 text-sm text-muted">Choisissez le mot de passe de votre compte <span className="text-fg">{session.email}</span>.</p>
        <SetPasswordForm />
      </div>
    </main>
  );
}

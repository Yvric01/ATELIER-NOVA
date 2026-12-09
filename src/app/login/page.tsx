import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Monogram, Wordmark } from "@/components/brand";

export const metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <main className="relative grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-line lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(214,185,140,.14),transparent_55%),radial-gradient(ellipse_at_80%_90%,rgba(120,120,140,.12),transparent_50%)]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3 text-accent">
            <Monogram />
            <Wordmark className="text-fg" />
          </div>
          <div className="max-w-lg">
            <p className="mb-4 text-[11px] uppercase tracking-[0.25em] text-accent">Studio privé de création</p>
            <h1 className="font-display text-6xl leading-[0.95] tracking-tight">
              De l&apos;idée <em className="text-accent">au dossier</em> d&apos;atelier.
            </h1>
            <p className="mt-6 max-w-md text-muted">
              Brief, concepts, édition par zones, conseil matières et dossier technique — un seul espace de travail, réservé aux personnes invitées.
            </p>
          </div>
          <p className="text-xs text-dim">Accès sur invitation uniquement.</p>
        </div>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-10 flex items-center gap-3 text-accent lg:hidden">
            <Monogram />
            <Wordmark className="text-fg" />
          </div>
          <h2 className="font-display text-4xl">Connexion</h2>
          <p className="mb-8 mt-2 text-sm text-muted">Entrez vos identifiants du studio.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

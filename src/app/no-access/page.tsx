import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Monogram } from "@/components/brand";

export const metadata = { title: "Accès refusé" };

export default async function NoAccess() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.member?.status === "active") redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center p-6 text-center">
      <div className="max-w-md">
        <Monogram className="mx-auto mb-6 text-accent" />
        <h1 className="font-display text-4xl">Accès non autorisé</h1>
        <p className="mt-3 text-sm text-muted">
          Le compte <span className="text-fg">{session.email}</span> n&apos;est pas (ou plus) membre du studio. Contactez l&apos;administrateur pour obtenir une invitation.
        </p>
        <form action="/auth/signout" method="post" className="mt-8">
          <button className="text-sm text-accent underline-offset-4 hover:underline">Se déconnecter</button>
        </form>
      </div>
    </main>
  );
}

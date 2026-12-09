import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hasAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { imageProviderStatus } from "@/lib/ai/images";
import { Badge, Card, SectionTitle } from "@/components/ui";

export const metadata = { title: "Réglages — Atelier Nova" };

type Usage = { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };

export default async function SettingsPage() {
  await requireAdmin();
  const supabase = await createClient();
  // eslint-disable-next-line react-hooks/purity -- composant serveur rendu à chaque requête
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: gens }, { data: members }, { count: projects }, { count: assets }] = await Promise.all([
    supabase.from("studio_generations").select("kind, provider, model, status, usage, created_by, created_at").gte("created_at", since).limit(5000),
    supabase.from("studio_members").select("user_id, email, display_name"),
    supabase.from("studio_projects").select("id", { count: "exact", head: true }),
    supabase.from("studio_assets").select("id", { count: "exact", head: true }),
  ]);
  const name = (id: string) => { const m = members?.find((x) => x.user_id === id); return m ? (m.display_name as string) || (m.email as string) : "—"; };
  const rows = gens ?? [];
  const tok = rows.reduce((a, g) => {
    const u = (g.usage ?? {}) as Usage;
    a.input += u.input_tokens ?? 0; a.output += u.output_tokens ?? 0; a.cacheRead += u.cache_read_input_tokens ?? 0; a.cacheWrite += u.cache_creation_input_tokens ?? 0;
    return a;
  }, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
  const byKind = Object.entries(rows.reduce<Record<string, number>>((a, g) => ({ ...a, [g.kind]: (a[g.kind] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const byUser = Object.entries(rows.reduce<Record<string, number>>((a, g) => ({ ...a, [g.created_by]: (a[g.created_by] ?? 0) + 1 }), {}));
  const failed = rows.filter((g) => g.status === "failed").length;
  const renders = rows.filter((g) => g.kind === "render" && g.status === "succeeded").length;
  const img = imageProviderStatus();
  const services: [string, boolean, string][] = [
    ["Supabase (base, authentification, stockage)", true, "Configuré"],
    ["Clé service Supabase (invitations)", hasAdminClient(), hasAdminClient() ? "Présente" : "Absente — invitations impossibles"],
    [
      "IA texte & vision (brief, concepts, styliste…)",
      serverEnv.textProvider() !== "none",
      serverEnv.textProvider() === "anthropic"
        ? `Claude · ${serverEnv.anthropicModel()}`
        : serverEnv.textProvider() === "gemini"
          ? `Gemini · ${serverEnv.geminiTextModel()}`
          : "Aucune clé (GEMINI_API_KEY ou ANTHROPIC_API_KEY) — fonctions IA désactivées",
    ],
    ["Rendus photo IA", img.configured, img.configured ? `${img.provider} · ${img.model}` : `Clé ${img.provider === "openai" ? "OPENAI_API_KEY" : "GEMINI_API_KEY"} absente (optionnel)`],
  ];
  const n = (x: number) => x.toLocaleString("fr-FR");
  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:px-10">
      <SectionTitle eyebrow="Administration" title={<><em className="text-accent">Réglages</em> & consommation</>} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-2xl">Services</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {services.map(([l, ok, d]) => (
              <li key={l} className="flex items-start justify-between gap-3">
                <span><span className="text-fg">{l}</span><span className="block text-xs text-dim">{d}</span></span>
                <Badge tone={ok ? "ok" : "warn"}>{ok ? "Actif" : "Inactif"}</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-dim">Les clés sont lues côté serveur uniquement (variables d&apos;environnement de l&apos;hébergeur) et ne sont jamais transmises au navigateur.</p>
        </Card>
        <Card className="p-6">
          <h2 className="font-display text-2xl">Garde-fous budget</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs text-dim">Appels IA / jour / personne</dt><dd className="font-display text-3xl">{serverEnv.dailyAiLimit()}</dd><dd className="text-xs text-dim">AI_DAILY_LIMIT</dd></div>
            <div><dt className="text-xs text-dim">Rendus / jour / personne</dt><dd className="font-display text-3xl">{serverEnv.dailyImageLimit()}</dd><dd className="text-xs text-dim">IMAGE_DAILY_LIMIT</dd></div>
            <div><dt className="text-xs text-dim">Collaborateurs max.</dt><dd className="font-display text-3xl">{serverEnv.maxCollaborators()}</dd><dd className="text-xs text-dim">MAX_COLLABORATORS</dd></div>
            <div><dt className="text-xs text-dim">Projets · fichiers</dt><dd className="font-display text-3xl">{n(projects ?? 0)} · {n(assets ?? 0)}</dd></div>
          </dl>
        </Card>
        <Card className="p-6 lg:col-span-2">
          <h2 className="font-display text-2xl">Consommation (30 derniers jours)</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-4">
            <Stat label="Appels IA" value={n(rows.length)} sub={`${failed} échec(s)`} />
            <Stat label="Jetons entrée" value={n(tok.input)} sub={`+ ${n(tok.cacheRead)} lus en cache`} />
            <Stat label="Jetons sortie" value={n(tok.output)} sub="raisonnement inclus" />
            <Stat label="Rendus image" value={n(renders)} sub={img.provider} />
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2 text-[11px] uppercase tracking-[0.12em] text-dim">Par type</p>
              <ul className="space-y-1 text-sm">{byKind.map(([k, c]) => <li key={k} className="flex justify-between border-b border-line pb-1"><span className="text-muted">{k}</span><span>{c}</span></li>)}</ul>
            </div>
            <div>
              <p className="mb-2 text-[11px] uppercase tracking-[0.12em] text-dim">Par membre</p>
              <ul className="space-y-1 text-sm">{byUser.map(([u, c]) => <li key={u} className="flex justify-between border-b border-line pb-1"><span className="text-muted">{name(u)}</span><span>{c}</span></li>)}</ul>
            </div>
          </div>
          <p className="mt-5 text-xs text-dim">Le coût exact figure dans les consoles des fournisseurs (Anthropic, Google ou OpenAI). Multipliez les jetons par le tarif en vigueur de votre modèle pour une estimation.</p>
        </Card>
        <Card className="p-6 lg:col-span-2">
          <h2 className="font-display text-2xl">Sauvegardes</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Toutes les données (projets, concepts, versions, dossiers, historique) sont dans Postgres ; chaque version est un instantané immuable.</li>
            <li>Les fichiers sont dans le bucket privé « studio » (accès par URL signées temporaires).</li>
            <li>Plan Supabase gratuit : pas de sauvegarde automatique restaurable — exportez régulièrement (<code className="font-mono">supabase db dump</code>) ou passez au plan Pro (sauvegardes quotidiennes). Procédure détaillée dans le README.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return <div><p className="text-xs text-dim">{label}</p><p className="font-display text-3xl">{value}</p><p className="text-xs text-dim">{sub}</p></div>;
}

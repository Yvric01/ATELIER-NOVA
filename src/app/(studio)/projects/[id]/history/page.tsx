import { loadProject } from "@/lib/project-context";

const LABELS: Record<string, string> = {
  "project.created": "a créé le projet", "project.updated": "a modifié le projet", "project.duplicated": "a dupliqué le projet",
  "brief.updated": "a modifié le brief", "brief.analyzed": "a lancé l'analyse du brief",
  "concepts.generated": "a généré des concepts", "concept.variant": "a créé une variante", "concept.selected": "a sélectionné un concept",
  "concept.deleted": "a supprimé un concept", "version.saved": "a enregistré une version", "version.deleted": "a supprimé une version",
  "asset.added": "a ajouté un fichier", "asset.deleted": "a supprimé un fichier", "render.generated": "a généré un rendu photo",
  "stylist.message": "a échangé avec le styliste", "stylist.applied": "a appliqué une proposition du styliste",
  "techpack.generated": "a généré le dossier technique", "techpack.updated": "a modifié le dossier technique",
  "access.updated": "a modifié les accès", "access.revoked": "a retiré un accès",
};

export default async function HistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await loadProject(id);
  const [{ data: rows }, { data: members }, { data: gens }] = await Promise.all([
    supabase.from("studio_activity").select("*").eq("project_id", id).order("created_at", { ascending: false }).limit(300),
    supabase.from("studio_members").select("user_id, email, display_name"),
    supabase.from("studio_generations").select("kind, provider, model, status, created_at").eq("project_id", id).order("created_at", { ascending: false }).limit(200),
  ]);
  const names = Object.fromEntries((members ?? []).map((m) => [m.user_id, (m.display_name as string) || (m.email as string).split("@")[0]]));
  const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
  const ok = (gens ?? []).filter((g) => g.status === "succeeded").length;
  return (
    <div className="mx-auto grid max-w-[1300px] gap-10 px-6 py-8 lg:grid-cols-[1fr_340px] lg:px-8">
      <section>
        <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Traçabilité</p>
        <h2 className="mb-6 font-display text-3xl">Historique des modifications</h2>
        <ol className="relative space-y-0 border-l border-line pl-6">
          {(rows ?? []).map((r) => {
            const d = (r.details ?? {}) as Record<string, unknown>;
            const extra = d.version ? ` (V${d.version}${d.label ? ` — ${d.label}` : ""})` : d.title ? ` « ${d.title} »` : d.direction ? ` — ${d.direction}` : d.count ? ` (${d.count})` : "";
            return (
              <li key={r.id} className="relative pb-5">
                <span className="absolute -left-[29px] top-1.5 size-2 rounded-full bg-accent/70 ring-4 ring-ink" />
                <p className="text-sm text-fg"><span className="text-accent-2">{r.user_id ? names[r.user_id] ?? "Membre retiré" : "Système"}</span> {LABELS[r.action] ?? r.action}{extra}</p>
                <p className="text-xs text-dim">{fmt(r.created_at)}</p>
              </li>
            );
          })}
          {!rows?.length ? <li className="text-sm text-muted">Aucune activité enregistrée.</li> : null}
        </ol>
      </section>
      <aside>
        <div className="rounded-xl border border-line bg-panel p-5">
          <h3 className="font-display text-2xl">Appels IA</h3>
          <p className="text-sm text-muted">{ok} réussi(s), {(gens?.length ?? 0) - ok} échoué(s) sur ce projet.</p>
          <ul className="mt-4 space-y-2 text-xs">
            {(gens ?? []).slice(0, 25).map((g, i) => (
              <li key={i} className="flex justify-between gap-2 border-b border-line pb-1.5">
                <span className="text-muted">{g.kind} · {g.provider}{g.status === "failed" ? <span className="text-danger"> · échec</span> : null}</span>
                <span className="text-dim">{new Date(g.created_at).toLocaleDateString("fr-FR")}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

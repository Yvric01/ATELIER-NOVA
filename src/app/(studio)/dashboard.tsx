"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Copy, MoreHorizontal, Plus, Search, Star, Trash2 } from "lucide-react";
import { PROJECT_CATEGORIES, PROJECT_STATUSES, SEASONS, categoryLabel, seasonLabel, statusLabel } from "@/lib/constants";
import type { DesignSpec } from "@/lib/design/spec";
import type { Project } from "@/lib/types";
import { Flat } from "@/components/flat";
import { Badge, Button, Empty, Input, Select, SectionTitle, api, cx, useToast } from "@/components/ui";
import { NewProjectDialog } from "@/components/new-project";

const STATUS_TONE: Record<string, "neutral" | "accent" | "ok" | "warn"> = {
  idea: "neutral", design: "neutral", prototype: "accent", validation: "warn", manufacturing_ready: "ok",
};

export function Dashboard({ projects, favorites, covers, collections, canCreate, userId }: {
  projects: Project[]; favorites: string[]; covers: Record<string, DesignSpec>; collections: { id: string; name: string }[]; canCreate: boolean; userId: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [status, setStatus] = useState("all");
  const [season, setSeason] = useState("all");
  const [scope, setScope] = useState<"active" | "favorites" | "archived">("active");
  const [sort, setSort] = useState<"updated" | "created" | "name">("updated");
  const [favs, setFavs] = useState(new Set(favorites));
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return projects
      .filter((p) => (scope === "archived" ? p.is_archived : !p.is_archived))
      .filter((p) => scope !== "favorites" || favs.has(p.id))
      .filter((p) => cat === "all" || p.category === cat)
      .filter((p) => status === "all" || p.status === status)
      .filter((p) => season === "all" || p.season === season)
      .filter((p) => !needle || `${p.name} ${p.description ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "created" ? b.created_at.localeCompare(a.created_at) : b.updated_at.localeCompare(a.updated_at)));
  }, [projects, q, cat, status, season, scope, sort, favs]);

  const recent = projects.filter((p) => !p.is_archived).slice(0, 4);
  const counts = PROJECT_STATUSES.map((s) => ({ ...s, n: projects.filter((p) => !p.is_archived && p.status === s.id).length }));

  async function toggleFav(id: string) {
    const r = await api<{ favorite: boolean }>(`/api/projects/${id}/favorite`, { method: "POST" });
    setFavs((s) => {
      const n = new Set(s);
      if (r.favorite) n.add(id); else n.delete(id);
      return n;
    });
  }
  async function act(p: Project, action: "duplicate" | "archive" | "unarchive" | "delete") {
    try {
      if (action === "duplicate") {
        const r = await api<{ id: string }>(`/api/projects/${p.id}/duplicate`, { method: "POST" });
        toast("Projet dupliqué", "ok");
        router.push(`/projects/${r.id}`);
        return;
      }
      if (action === "delete") {
        if (!confirm(`Supprimer définitivement « ${p.name} » et tous ses fichiers ?`)) return;
        await api(`/api/projects/${p.id}`, { method: "DELETE" });
        toast("Projet supprimé", "ok");
      } else {
        await api(`/api/projects/${p.id}`, { method: "PATCH", body: { is_archived: action === "archive" } });
        toast(action === "archive" ? "Projet archivé" : "Projet restauré", "ok");
      }
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    }
  }

  const collName = (id: string | null) => collections.find((c) => c.id === id)?.name;

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-10 lg:px-10">
      <SectionTitle eyebrow="Tableau de bord" title={<>Vos <em className="text-accent">projets</em></>}>
        {canCreate ? (
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            Nouveau projet
          </Button>
        ) : null}
      </SectionTitle>

      <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-5">
        {counts.map((c) => (
          <button key={c.id} onClick={() => { setStatus(status === c.id ? "all" : c.id); setScope("active"); }} className={cx("bg-panel px-4 py-3 text-left transition-colors hover:bg-panel-2", status === c.id && "bg-panel-3")}>
            <p className="font-display text-3xl leading-none">{c.n}</p>
            <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-muted">{c.label}</p>
          </button>
        ))}
      </div>

      {recent.length > 0 && scope === "active" && !q && cat === "all" && status === "all" && season === "all" ? (
        <section className="mt-10">
          <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.2em] text-muted">Récemment modifiés</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {recent.map((p) => (
              <Link key={p.id} href={`/projects/${p.id}`} className="group flex items-center gap-3 rounded-xl border border-line bg-panel p-2 pr-4 transition-colors hover:border-line-2 hover:bg-panel-2">
                <div className="board-plain size-16 shrink-0 overflow-hidden rounded-lg">
                  {covers[p.id] ? <Flat spec={covers[p.id]} idPrefix={`r${p.id.slice(0, 8)}`} className="size-full p-1" opts={{ shadow: false }} /> : null}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm text-fg group-hover:text-accent">{p.name}</p>
                  <p className="text-xs text-dim">{new Date(p.updated_at).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-10 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dim" />
          <Input placeholder="Rechercher un projet…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <div className="flex rounded-md border border-line-2 bg-panel-2 p-0.5 text-sm">
          {([["active", "Actifs"], ["favorites", "Favoris"], ["archived", "Archivés"]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setScope(id)} className={cx("rounded px-3 py-1.5 transition-colors", scope === id ? "bg-panel-3 text-fg" : "text-muted hover:text-fg")}>{label}</button>
          ))}
        </div>
        <Select className="w-auto" value={cat} onChange={(e) => setCat(e.target.value)} options={[{ id: "all", label: "Toutes catégories" }, ...PROJECT_CATEGORIES]} />
        <Select className="w-auto" value={season} onChange={(e) => setSeason(e.target.value)} options={[{ id: "all", label: "Toutes saisons" }, ...SEASONS]} />
        <Select className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ id: "all", label: "Tous statuts" }, ...PROJECT_STATUSES]} />
        <Select className="w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} options={[{ id: "updated", label: "Modifiés récemment" }, { id: "created", label: "Créés récemment" }, { id: "name", label: "Nom A→Z" }]} />
      </div>

      <div className="mt-6">
        {filtered.length === 0 ? (
          <Empty title={projects.length ? "Aucun projet ne correspond" : "Votre studio est vide"}>
            {projects.length ? "Modifiez les filtres ou la recherche." : "Créez un premier projet : décrivez une idée, l'équipe IA du studio vous propose des concepts."}
            {!projects.length && canCreate ? <div className="mt-5"><Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Nouveau projet</Button></div> : null}
          </Empty>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {filtered.map((p, i) => (
              <article key={p.id} className="fade-up group relative overflow-hidden rounded-2xl border border-line bg-panel transition-all hover:-translate-y-0.5 hover:border-line-2 hover:shadow-[0_20px_40px_-20px_rgba(0,0,0,.8)]" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
                <Link href={`/projects/${p.id}`} className="block">
                  <div className="board relative aspect-[4/3.4] overflow-hidden">
                    {covers[p.id] ? (
                      <div className="absolute inset-0 grid grid-cols-2 gap-0 p-3">
                        <Flat spec={covers[p.id]} idPrefix={`c${p.id.slice(0, 8)}f`} />
                        <Flat spec={covers[p.id]} view="back" idPrefix={`c${p.id.slice(0, 8)}b`} />
                      </div>
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <p className="font-display text-2xl italic text-black/35">{categoryLabel(p.category)}</p>
                      </div>
                    )}
                    <div className="absolute left-3 top-3"><Badge tone={STATUS_TONE[p.status]} className="bg-ink/80 backdrop-blur">{statusLabel(p.status)}</Badge></div>
                  </div>
                  <div className="p-4">
                    <h3 className="truncate text-[15px] font-medium text-fg">{p.name}</h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <span>{categoryLabel(p.category)}</span><span className="text-dim">·</span><span>{seasonLabel(p.season)}</span>
                      {collName(p.collection_id) ? <><span className="text-dim">·</span><span className="text-accent/80">{collName(p.collection_id)}</span></> : null}
                    </p>
                    <p className="mt-2 text-[11px] text-dim">
                      Créé le {new Date(p.created_at).toLocaleDateString("fr-FR")} · modifié {new Date(p.updated_at).toLocaleDateString("fr-FR")}
                      {p.owner_id !== userId ? " · partagé" : ""}
                    </p>
                  </div>
                </Link>
                <button onClick={() => toggleFav(p.id)} className="absolute right-3 top-3 rounded-full bg-ink/70 p-1.5 backdrop-blur transition-colors hover:bg-ink" title={favs.has(p.id) ? "Retirer des favoris" : "Ajouter aux favoris"}>
                  <Star className={cx("size-4", favs.has(p.id) ? "fill-accent text-accent" : "text-muted")} />
                </button>
                <CardMenu p={p} onAct={(a) => act(p, a)} />
              </article>
            ))}
          </div>
        )}
      </div>
      <NewProjectDialog open={creating} onClose={() => setCreating(false)} collections={collections} />
    </div>
  );
}

function CardMenu({ p, onAct }: { p: Project; onAct: (a: "duplicate" | "archive" | "unarchive" | "delete") => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="absolute bottom-3 right-3">
      <button onClick={() => setOpen((o) => !o)} className="rounded-md p-1.5 text-dim hover:bg-panel-3 hover:text-fg" aria-label="Actions">
        <MoreHorizontal className="size-4" />
      </button>
      {open ? (
        <div className="absolute bottom-9 right-0 z-20 w-44 overflow-hidden rounded-lg border border-line-2 bg-panel-2 py-1 text-sm shadow-xl" onMouseLeave={() => setOpen(false)}>
          <MenuItem icon={<Copy className="size-4" />} onClick={() => onAct("duplicate")}>Dupliquer</MenuItem>
          {p.is_archived ? (
            <MenuItem icon={<ArchiveRestore className="size-4" />} onClick={() => onAct("unarchive")}>Restaurer</MenuItem>
          ) : (
            <MenuItem icon={<Archive className="size-4" />} onClick={() => onAct("archive")}>Archiver</MenuItem>
          )}
          <MenuItem icon={<Trash2 className="size-4" />} danger onClick={() => onAct("delete")}>Supprimer</MenuItem>
        </div>
      ) : null}
    </div>
  );
}
function MenuItem({ children, icon, onClick, danger }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={cx("flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-panel-3", danger ? "text-danger" : "text-fg")}>
      {icon}{children}
    </button>
  );
}

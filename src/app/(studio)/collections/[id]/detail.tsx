"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, ChevronLeft, Plus, ScanSearch, Trash2 } from "lucide-react";
import type { Collection, Project } from "@/lib/types";
import type { DesignSpec } from "@/lib/design/spec";
import type { CollectionReview } from "@/lib/ai/schemas";
import { categoryLabel, seasonLabel, statusLabel } from "@/lib/constants";
import { Flat } from "@/components/flat";
import { Badge, Button, Card, Empty, Select, Swatch, Working, api, useToast } from "@/components/ui";
import { NewProjectDialog } from "@/components/new-project";

type Identity = { story?: string; palette?: { name: string; hex: string; role: string }[]; materials?: { material: string; role: string }[]; designLanguage?: string[]; lastReview?: CollectionReview & { at: string } };

export function CollectionDetail({ collection, projects, covers, unassigned, canManage }: {
  collection: Collection; projects: Project[]; covers: Record<string, DesignSpec>; unassigned: { id: string; name: string }[]; canManage: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const id = collection.identity as Identity;
  const [review, setReview] = useState<(CollectionReview & { at?: string }) | null>(id.lastReview ?? null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState("");
  const [newOpen, setNewOpen] = useState(false);

  async function runReview() {
    setBusy(true);
    try { setReview(await api<CollectionReview>(`/api/collections/${collection.id}/review`, { method: "POST" })); }
    catch (e) { toast((e as Error).message, "danger"); } finally { setBusy(false); }
  }
  async function attach(projectId: string, collectionId: string | null) {
    try { await api(`/api/projects/${projectId}`, { method: "PATCH", body: { collection_id: collectionId } }); setAdding(""); router.refresh(); }
    catch (e) { toast((e as Error).message, "danger"); }
  }
  async function remove() {
    if (!confirm("Supprimer la collection ? Les projets sont conservés.")) return;
    try { await api(`/api/collections/${collection.id}`, { method: "DELETE" }); router.push("/collections"); router.refresh(); }
    catch (e) { toast((e as Error).message, "danger"); }
  }

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-8 lg:px-10">
      <Link href="/collections" className="flex items-center gap-1 text-xs text-muted hover:text-fg"><ChevronLeft className="size-3.5" /> Collections</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-accent">{seasonLabel(collection.season)} · {projects.length} produit{projects.length > 1 ? "s" : ""}</p>
          <h1 className="font-display text-5xl">{collection.name}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" icon={<ScanSearch className="size-4" />} onClick={runReview} disabled={busy || !projects.length}>Analyser la cohérence</Button>
          {canManage ? <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={remove} title="Supprimer la collection" /> : null}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div>
          {projects.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {projects.map((p) => (
                <div key={p.id} className="overflow-hidden rounded-xl border border-line bg-panel">
                  <Link href={`/projects/${p.id}`} className="board grid grid-cols-2 gap-1 p-3">
                    {covers[p.id] ? (<><Flat spec={covers[p.id]} view="front" idPrefix={`cd${p.id.slice(0, 6)}f`} /><Flat spec={covers[p.id]} view="back" idPrefix={`cd${p.id.slice(0, 6)}b`} /></>) : <div className="col-span-2 h-40" />}
                  </Link>
                  <div className="flex items-start justify-between gap-2 p-4">
                    <div>
                      <Link href={`/projects/${p.id}`} className="font-display text-xl hover:text-accent">{p.name}</Link>
                      <p className="text-xs text-dim">{categoryLabel(p.category)} · {statusLabel(p.status)}</p>
                    </div>
                    {canManage ? <button className="text-xs text-dim hover:text-danger" onClick={() => attach(p.id, null)} title="Retirer de la collection">Retirer</button> : null}
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty title="Collection vide">Ajoutez des projets existants ou créez-en un nouveau.</Empty>}
          {canManage ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Select className="w-72" value={adding} onChange={(e) => setAdding(e.target.value)} options={[{ id: "", label: "Ajouter un projet existant…" }, ...unassigned.map((p) => ({ id: p.id, label: p.name }))]} />
              <Button size="sm" disabled={!adding} onClick={() => attach(adding, collection.id)}>Ajouter</Button>
              <Button size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setNewOpen(true)}>Nouveau projet dans la collection</Button>
            </div>
          ) : null}
        </div>

        <aside className="space-y-5">
          {busy ? <Working label="Analyse de la cohérence…" /> : null}
          {review ? (
            <Card className="p-5">
              <h3 className="font-display text-2xl">Cohérence</h3>
              {review.at ? <p className="text-xs text-dim">Analyse du {new Date(review.at).toLocaleDateString("fr-FR")}</p> : null}
              <p className="mt-2 text-sm text-fg">{review.summary}</p>
              {review.strengths.length ? <ul className="mt-3 list-disc space-y-0.5 pl-4 text-sm text-ok">{review.strengths.map((s) => <li key={s}>{s}</li>)}</ul> : null}
              {review.issues.map((i) => (
                <div key={i.product + i.issue} className="mt-3 rounded-lg border border-warn/30 bg-warn/5 p-3 text-sm">
                  <p className="flex gap-2 text-warn"><AlertTriangle className="mt-0.5 size-4 shrink-0" /><span><strong>{i.product}</strong> — {i.issue}</span></p>
                  <p className="mt-1 text-muted">{i.suggestion}</p>
                </div>
              ))}
              {review.missingPieces.length ? <><p className="mt-3 text-[11px] uppercase tracking-[0.12em] text-dim">Pièces à envisager</p><ul className="list-disc pl-4 text-sm text-muted">{review.missingPieces.map((s) => <li key={s}>{s}</li>)}</ul></> : null}
            </Card>
          ) : null}
          <Card className="p-5">
            <h3 className="font-display text-2xl">Identité</h3>
            {id.story ? <p className="mt-2 text-sm leading-relaxed text-muted">{id.story}</p> : collection.brief ? <p className="mt-2 whitespace-pre-line text-sm text-muted">{collection.brief}</p> : <p className="mt-2 text-sm text-dim">Aucune identité définie.</p>}
            {id.palette?.length ? (
              <div className="mt-4 space-y-1.5">{id.palette.map((p) => <p key={p.hex + p.name} className="flex items-center gap-2 text-xs text-muted"><Swatch color={p.hex} size={16} /> {p.name} <span className="text-dim">· {p.role}</span></p>)}</div>
            ) : null}
            {id.materials?.length ? <><p className="mt-4 text-[11px] uppercase tracking-[0.12em] text-dim">Matières</p><ul className="text-sm text-muted">{id.materials.map((m) => <li key={m.material}><span className="text-fg">{m.material}</span> — {m.role}</li>)}</ul></> : null}
            {id.designLanguage?.length ? <><p className="mt-4 text-[11px] uppercase tracking-[0.12em] text-dim">Langage de design</p><div className="mt-1 flex flex-wrap gap-1.5">{id.designLanguage.map((d) => <Badge key={d}>{d}</Badge>)}</div></> : null}
          </Card>
        </aside>
      </div>
      <NewProjectDialog open={newOpen} onClose={() => setNewOpen(false)} collections={[{ id: collection.id, name: collection.name }]} defaultCollection={collection.id} defaultSeason={collection.season} />
    </div>
  );
}

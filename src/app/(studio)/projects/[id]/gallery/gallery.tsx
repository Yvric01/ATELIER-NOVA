"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, FileText, Pencil, PenTool, Trash2 } from "lucide-react";
import type { Asset, Version } from "@/lib/types";
import { Flat } from "@/components/flat";
import { Badge, Button, Empty, Modal, api, useToast } from "@/components/ui";
import { describeSpec } from "@/lib/design/describe";

type V = Version & { author: string | null };
const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });

export function Gallery({ projectId, projectName, editable, versions, assets }: {
  projectId: string; projectName: string; editable: boolean; versions: V[]; assets: (Asset & { url: string | null })[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [zoom, setZoom] = useState<(Asset & { url: string | null }) | null>(null);
  const [diff, setDiff] = useState<[V, V] | null>(null);
  const [pick, setPick] = useState<string[]>([]);

  async function rename(v: V) {
    const label = prompt("Nom de la version", v.label ?? "");
    if (label === null) return;
    try { await api(`/api/projects/${projectId}/versions/${v.id}`, { method: "PATCH", body: { label } }); router.refresh(); }
    catch (e) { toast((e as Error).message, "danger"); }
  }
  async function remove(v: V) {
    if (!confirm(`Supprimer la version ${v.version_number} ?`)) return;
    try { await api(`/api/projects/${projectId}/versions/${v.id}`, { method: "DELETE" }); router.refresh(); }
    catch (e) { toast((e as Error).message, "danger"); }
  }
  async function removeAsset(a: Asset) {
    if (!confirm("Supprimer ce visuel ?")) return;
    try { await api(`/api/projects/${projectId}/assets/${a.id}`, { method: "DELETE" }); setZoom(null); router.refresh(); }
    catch (e) { toast((e as Error).message, "danger"); }
  }
  const togglePick = (id: string) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p.slice(-1), id]));

  return (
    <div className="mx-auto max-w-[1500px] space-y-12 px-6 py-8 lg:px-8">
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Historique des versions</p>
            <h2 className="font-display text-3xl">Versions enregistrées</h2>
            <p className="text-sm text-muted">Instantanés immuables de la conception. Cochez deux versions pour les comparer.</p>
          </div>
          <Button variant="outline" disabled={pick.length !== 2} onClick={() => {
            const [a, b] = pick.map((id) => versions.find((v) => v.id === id)!).sort((x, y) => x.version_number - y.version_number);
            setDiff([a, b]);
          }}>Comparer 2 versions</Button>
        </div>
        {versions.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {versions.map((v) => (
              <article key={v.id} className="overflow-hidden rounded-xl border border-line bg-panel">
                <Link href={`/projects/${projectId}/editor?version=${v.id}`} className="board grid grid-cols-2 gap-1 p-3">
                  <Flat spec={v.spec} view="front" idPrefix={`g${v.id.slice(0, 6)}f`} />
                  <Flat spec={v.spec} view="back" idPrefix={`g${v.id.slice(0, 6)}b`} />
                </Link>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xl">V{v.version_number}{v.label ? <span className="text-muted"> — {v.label}</span> : null}</p>
                    <input type="checkbox" className="accent-[#d6b98c]" checked={pick.includes(v.id)} onChange={() => togglePick(v.id)} title="Comparer" />
                  </div>
                  <p className="text-xs text-dim">{fmt(v.created_at)}{v.author ? ` · ${v.author}` : ""}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Link href={`/projects/${projectId}/editor?version=${v.id}`}><Button size="sm" variant="outline" icon={<PenTool className="size-3.5" />}>Éditer</Button></Link>
                    <Link href={`/projects/${projectId}/techpack?version=${v.id}`}><Button size="sm" variant="ghost" icon={<FileText className="size-3.5" />}>Dossier</Button></Link>
                    {editable ? <Button size="sm" variant="ghost" icon={<Pencil className="size-3.5" />} onClick={() => rename(v)} title="Renommer" /> : null}
                    {editable ? <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => remove(v)} title="Supprimer" /> : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty title="Aucune version">Ouvrez l'éditeur et enregistrez une version pour figer un état de la conception.</Empty>
        )}
      </section>

      <section>
        <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Visuels</p>
        <h2 className="mb-5 font-display text-3xl">Rendus & exports</h2>
        {assets.length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            {assets.map((a) => (
              <button key={a.id} onClick={() => setZoom(a)} className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-line bg-panel-2">
                {a.url && a.mime_type?.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.url} alt={a.caption ?? ""} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                ) : <span className="flex size-full items-center justify-center text-xs text-muted"><FileText className="mr-1 size-4" />{a.caption ?? "Document"}</span>}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 p-2 text-left text-[11px] text-white/90">{a.caption}</span>
              </button>
            ))}
          </div>
        ) : (
          <Empty title="Aucun visuel">Les rendus photo IA (depuis l'éditeur) et les PDF de dossiers techniques apparaîtront ici.</Empty>
        )}
      </section>

      <Modal open={!!zoom} onClose={() => setZoom(null)} title={zoom?.caption ?? "Visuel"} wide>
        {zoom ? (
          <div className="space-y-4">
            {zoom.url && zoom.mime_type?.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={zoom.url} alt="" className="mx-auto max-h-[70vh] rounded-lg" />
            ) : null}
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {zoom.kind === "render" ? <Badge tone="warn">Visualisation IA — non contractuelle</Badge> : null}
              {typeof zoom.meta?.model === "string" ? <span>Modèle : {zoom.meta.model as string}</span> : null}
              <span>{fmt(zoom.created_at)}</span>
              <span className="ml-auto flex gap-2">
                {zoom.url ? <a href={zoom.url} download={`${projectName}-${zoom.id.slice(0, 6)}`} target="_blank" rel="noreferrer"><Button size="sm" variant="outline" icon={<Download className="size-4" />}>Télécharger</Button></a> : null}
                {editable ? <Button size="sm" variant="danger" icon={<Trash2 className="size-4" />} onClick={() => removeAsset(zoom)}>Supprimer</Button> : null}
              </span>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal open={!!diff} onClose={() => setDiff(null)} title={diff ? `V${diff[0].version_number} → V${diff[1].version_number}` : ""} wide>
        {diff ? <VersionDiff a={diff[0]} b={diff[1]} /> : null}
      </Modal>
    </div>
  );
}

function VersionDiff({ a, b }: { a: V; b: V }) {
  const da = describeSpec(a.spec), db = describeSpec(b.spec);
  const changes: string[] = [];
  db.forEach((x) => { if (!da.includes(x)) changes.push(`+ ${x}`); });
  da.forEach((x) => { if (!db.includes(x)) changes.push(`− ${x}`); });
  for (const z of b.spec.zones) {
    const old = a.spec.zones.find((y) => y.zone === z.zone);
    if (!old) { changes.push(`+ zone ${z.zone}`); continue; }
    if (old.color !== z.color) changes.push(`Couleur ${z.zone} : ${old.color} → ${z.color}`);
    if (old.material !== z.material) changes.push(`Matière ${z.zone} : ${old.material || "—"} → ${z.material || "—"}`);
    if (old.texture !== z.texture || old.finish !== z.finish || old.print !== z.print) changes.push(`Aspect ${z.zone} modifié`);
  }
  const ca = a.spec.components.length, cb = b.spec.components.length;
  if (ca !== cb) changes.push(`Éléments : ${ca} → ${cb}`);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr_300px]">
      {[a, b].map((v) => (
        <div key={v.id} className="board grid grid-cols-2 gap-1 rounded-lg p-3">
          <Flat spec={v.spec} view="front" idPrefix={`df${v.id.slice(0, 6)}f`} />
          <Flat spec={v.spec} view="back" idPrefix={`df${v.id.slice(0, 6)}b`} />
          <p className="col-span-2 text-center text-xs text-[#55524b]">V{v.version_number}</p>
        </div>
      ))}
      <div>
        <p className="mb-2 text-[11px] uppercase tracking-[0.14em] text-dim">Différences</p>
        {changes.length ? <ul className="space-y-1 text-sm text-muted">{changes.map((c) => <li key={c}>{c}</li>)}</ul> : <p className="text-sm text-muted">Aucune différence de structure détectée.</p>}
      </div>
    </div>
  );
}

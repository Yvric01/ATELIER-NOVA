"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Columns3, GitBranch, PenTool, Sparkles, Trash2 } from "lucide-react";
import type { Concept, Project } from "@/lib/types";
import { VARIANT_DIRECTIONS } from "@/lib/constants";
import { FIT_LABELS, describeSpec } from "@/lib/design/describe";
import { Flat } from "@/components/flat";
import { Badge, Button, Empty, Modal, Swatch, Textarea, Working, api, cx, useToast } from "@/components/ui";

export function ConceptsBoard({ project, editable, concepts }: { project: Project; editable: boolean; concepts: Concept[] }) {
  const router = useRouter();
  const toast = useToast();
  const [compare, setCompare] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [variantOf, setVariantOf] = useState<Concept | null>(null);
  const [open, setOpen] = useState<Concept | null>(null);
  const byId = new Map(concepts.map((c) => [c.id, c]));

  async function select(c: Concept) {
    try {
      await api(`/api/projects/${project.id}/concepts/${c.id}/select`, { method: "POST" });
      toast(`« ${c.title} » sélectionné`, "ok");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    }
  }
  async function remove(c: Concept) {
    if (!confirm(`Supprimer le concept « ${c.title} » ?`)) return;
    try {
      await api(`/api/projects/${project.id}/concepts/${c.id}/select`, { method: "DELETE" });
      setCompare((x) => x.filter((i) => i !== c.id));
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    }
  }
  const toggleCompare = (id: string) => setCompare((x) => (x.includes(id) ? x.filter((i) => i !== id) : x.length >= 4 ? x : [...x, id]));

  if (!concepts.length) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <Empty icon={<Sparkles className="size-8" />} title="Aucun concept pour l'instant">
          Rédigez le brief dans l'onglet <Link className="text-accent underline" href={`/projects/${project.id}`}>Studio</Link> puis lancez la génération.
        </Empty>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] px-6 py-8 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Propositions</p>
          <h2 className="font-display text-3xl">Concepts & variantes</h2>
          <p className="text-sm text-muted">Comparez, sélectionnez le prototype à développer, déclinez-le en variantes sans perdre son identité.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-dim">{compare.length ? `${compare.length} sélectionné(s) pour comparaison` : "Cochez 2 à 4 concepts pour les comparer"}</span>
          <Button variant="outline" icon={<Columns3 className="size-4" />} disabled={compare.length < 2} onClick={() => setShowCompare(true)}>Comparer</Button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {concepts.map((c) => {
          const parent = c.parent_concept_id ? byId.get(c.parent_concept_id) : null;
          return (
            <article key={c.id} className={cx("fade-up flex flex-col overflow-hidden rounded-xl border bg-panel", c.is_selected ? "border-accent/60 shadow-[0_0_0_1px_rgba(214,185,140,.25)]" : "border-line")}>
              <button onClick={() => setOpen(c)} className="board grid grid-cols-2 gap-2 p-4 text-left" title="Voir le détail">
                <Flat spec={c.spec} view="front" idPrefix={`c${c.id.slice(0, 6)}f`} className="aspect-[440/520]" />
                <Flat spec={c.spec} view="back" idPrefix={`c${c.id.slice(0, 6)}b`} className="aspect-[440/520]" />
              </button>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c.is_selected ? <Badge tone="accent">Prototype retenu</Badge> : null}
                      {c.variant_label ? <Badge><GitBranch className="mr-1 inline size-3" />{c.variant_label}</Badge> : null}
                    </div>
                    <h3 className="mt-1.5 font-display text-2xl leading-tight">{c.title}</h3>
                    {c.tagline ? <p className="text-sm text-accent-2">{c.tagline}</p> : null}
                    {parent ? <p className="mt-0.5 text-xs text-dim">Variante de « {parent.title} »</p> : null}
                  </div>
                  <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-muted">
                    <input type="checkbox" className="accent-[#d6b98c]" checked={compare.includes(c.id)} onChange={() => toggleCompare(c.id)} /> Comparer
                  </label>
                </div>
                <div className="mt-3 flex gap-1.5">{c.palette.map((p) => <Swatch key={p.hex + p.name} color={p.hex} title={`${p.name} — ${p.role}`} />)}</div>
                <p className="mt-3 line-clamp-3 text-sm text-muted">{c.description}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  {editable && !c.is_selected ? <Button size="sm" variant="primary" icon={<Check className="size-4" />} onClick={() => select(c)}>Sélectionner</Button> : null}
                  <Link href={`/projects/${project.id}/editor?concept=${c.id}`}>
                    <Button size="sm" variant="outline" icon={<PenTool className="size-4" />}>Éditer</Button>
                  </Link>
                  {editable ? <Button size="sm" variant="ghost" icon={<GitBranch className="size-4" />} onClick={() => setVariantOf(c)}>Variante</Button> : null}
                  {editable ? <Button size="sm" variant="ghost" className="ml-auto" icon={<Trash2 className="size-4" />} onClick={() => remove(c)} title="Supprimer" /> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <ConceptDetail concept={open} onClose={() => setOpen(null)} />
      <VariantDialog project={project} concept={variantOf} onClose={() => setVariantOf(null)} />
      <Modal open={showCompare} onClose={() => setShowCompare(false)} title="Comparaison des concepts" wide>
        <CompareTable concepts={compare.map((id) => byId.get(id)).filter((c): c is Concept => !!c)} />
      </Modal>
    </div>
  );
}

function ConceptDetail({ concept: c, onClose }: { concept: Concept | null; onClose: () => void }) {
  return (
    <Modal open={!!c} onClose={onClose} title={c?.title ?? ""} wide>
      {c ? (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="board grid grid-cols-2 gap-3 rounded-lg p-4">
            <div><Flat spec={c.spec} view="front" idPrefix={`d${c.id.slice(0, 6)}f`} /><p className="mt-1 text-center text-[11px] uppercase tracking-widest text-[#55524b]">Face</p></div>
            <div><Flat spec={c.spec} view="back" idPrefix={`d${c.id.slice(0, 6)}b`} /><p className="mt-1 text-center text-[11px] uppercase tracking-widest text-[#55524b]">Dos</p></div>
          </div>
          <div className="space-y-4 text-sm">
            {c.tagline ? <p className="text-accent-2">{c.tagline}</p> : null}
            <p className="leading-relaxed text-fg">{c.description}</p>
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-dim">Palette</p>
              <div className="flex flex-wrap gap-3">{c.palette.map((p) => (
                <span key={p.hex + p.name} className="flex items-center gap-2 text-xs text-muted"><Swatch color={p.hex} /> {p.name} <span className="text-dim">· {p.role}</span></span>
              ))}</div>
            </div>
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-dim">Matières proposées</p>
              <ul className="space-y-1 text-muted">{c.materials.map((m, i) => <li key={i}><span className="text-fg">{m.zone}</span> — {m.material}. <span className="text-dim">{m.reason}</span></li>)}</ul>
            </div>
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-dim">Construction</p>
              <ul className="list-disc space-y-0.5 pl-4 text-muted">{c.construction.map((d) => <li key={d}>{d}</li>)}</ul>
            </div>
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-dim">Parti pris stylistique</p>
              <p className="whitespace-pre-line text-muted">{c.rationale}</p>
            </div>
            <p className="text-xs text-dim">Dessins à plat générés à partir de la spécification du concept — représentation de style, pas un patron industriel.</p>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function VariantDialog({ project, concept, onClose }: { project: Project; concept: Concept | null; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [direction, setDirection] = useState<string>("minimalist");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!concept) return;
    setBusy(true);
    try {
      await api(`/api/projects/${project.id}/concepts/${concept.id}/variant`, { body: { direction, custom: custom.trim() || null } });
      toast("Variante créée", "ok");
      onClose();
      setCustom("");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={!!concept} onClose={() => !busy && onClose()} title={`Variante de « ${concept?.title ?? ""} »`}>
      <p className="text-sm text-muted">L'IA conserve l'identité du concept et ne modifie que ce qui sert la direction choisie.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {[...VARIANT_DIRECTIONS, { id: "custom", label: "Direction libre" }].map((d) => (
          <button key={d.id} onClick={() => setDirection(d.id)} disabled={busy}
            className={cx("rounded-md border px-3 py-2 text-left text-sm", direction === d.id ? "border-accent bg-accent/10 text-accent" : "border-line-2 text-muted hover:text-fg")}>
            {d.label}
          </button>
        ))}
      </div>
      <Textarea className="mt-3" rows={3} value={custom} onChange={(e) => setCustom(e.target.value)} disabled={busy}
        placeholder={direction === "custom" ? "Décrivez la variante souhaitée…" : "Précision facultative (ex. garder la capuche, passer en noir)…"} />
      <div className="mt-4">
        {busy ? <Working label="Création de la variante…" hint="environ 1 min" /> : (
          <Button variant="primary" className="w-full" icon={<Sparkles className="size-4" />} onClick={go} disabled={direction === "custom" && !custom.trim()}>Créer la variante</Button>
        )}
      </div>
    </Modal>
  );
}

function CompareTable({ concepts }: { concepts: Concept[] }) {
  const rows: { label: string; render: (c: Concept) => React.ReactNode }[] = [
    { label: "Accroche", render: (c) => <span className="text-accent-2">{c.tagline}</span> },
    { label: "Coupe", render: (c) => FIT_LABELS[c.spec.fit] ?? c.spec.fit },
    { label: "Construction", render: (c) => <ul className="list-disc pl-4">{describeSpec(c.spec).map((d) => <li key={d}>{d}</li>)}</ul> },
    { label: "Palette", render: (c) => <div className="flex flex-wrap gap-1">{c.palette.map((p) => <Swatch key={p.hex + p.name} color={p.hex} title={p.name} />)}</div> },
    { label: "Matières", render: (c) => <ul className="space-y-0.5">{c.materials.map((m, i) => <li key={i}><span className="text-fg">{m.zone}</span> : {m.material}</li>)}</ul> },
    { label: "Détails", render: (c) => <ul className="list-disc pl-4">{c.construction.slice(0, 6).map((d) => <li key={d}>{d}</li>)}</ul> },
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-separate border-spacing-x-3 text-sm">
        <thead>
          <tr>
            <th className="w-28" />
            {concepts.map((c) => (
              <th key={c.id} className="align-top font-normal">
                <div className="board grid grid-cols-2 gap-1 rounded-lg p-2">
                  <Flat spec={c.spec} view="front" idPrefix={`x${c.id.slice(0, 6)}f`} />
                  <Flat spec={c.spec} view="back" idPrefix={`x${c.id.slice(0, 6)}b`} />
                </div>
                <p className="mt-2 text-left font-display text-xl">{c.title}</p>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="border-t border-line py-3 align-top text-[11px] uppercase tracking-[0.12em] text-dim">{r.label}</td>
              {concepts.map((c) => <td key={c.id} className="border-t border-line py-3 align-top text-muted">{r.render(c)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

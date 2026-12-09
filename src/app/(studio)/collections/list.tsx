"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Layers, Plus, Sparkles } from "lucide-react";
import type { Collection } from "@/lib/types";
import type { DesignSpec } from "@/lib/design/spec";
import { PRODUCT_CATEGORIES, SEASONS, seasonLabel } from "@/lib/constants";
import { Flat } from "@/components/flat";
import { Button, Empty, Field, Input, Modal, SectionTitle, Select, Swatch, Textarea, Working, api, cx, useToast } from "@/components/ui";

export function CollectionsList({ collections, byCol, covers, canCreate }: {
  collections: Collection[]; byCol: Record<string, string[]>; covers: Record<string, DesignSpec>; canCreate: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mx-auto max-w-[1500px] px-6 py-10 lg:px-10">
      <SectionTitle eyebrow="Saisons & collections" title={<>Les <em className="text-accent">collections</em></>}>
        {canCreate ? <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>Nouvelle collection</Button> : null}
      </SectionTitle>
      {collections.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {collections.map((c) => {
            const ids = byCol[c.id] ?? [];
            const palette = ((c.identity as { palette?: { hex: string; name: string }[] }).palette ?? []);
            return (
              <Link key={c.id} href={`/collections/${c.id}`} className="group overflow-hidden rounded-xl border border-line bg-panel transition-colors hover:border-accent/40">
                <div className="board grid h-48 grid-cols-4 gap-1 p-3">
                  {ids.slice(0, 4).map((id) => covers[id] ? <Flat key={id} spec={covers[id]} idPrefix={`cl${id.slice(0, 6)}`} /> : <div key={id} />)}
                  {!ids.length ? <div className="col-span-4 flex items-center justify-center text-[#77736a]"><Layers className="size-8" /></div> : null}
                </div>
                <div className="p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-accent">{seasonLabel(c.season)} · {ids.length} produit{ids.length > 1 ? "s" : ""}</p>
                  <h3 className="mt-1 font-display text-2xl group-hover:text-accent">{c.name}</h3>
                  {c.description ? <p className="mt-1 line-clamp-2 text-sm text-muted">{c.description}</p> : null}
                  <div className="mt-3 flex gap-1">{palette.slice(0, 8).map((p) => <Swatch key={p.hex + p.name} color={p.hex} size={14} title={p.name} />)}</div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <Empty icon={<Layers className="size-8" />} title="Aucune collection">Créez une collection cohérente : l'IA définit l'identité commune puis un concept par produit.</Empty>
      )}
      <NewCollection open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

const PICKS = PRODUCT_CATEGORIES.map((c) => ({ id: c.id, label: c.label }));

function NewCollection({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [name, setName] = useState("");
  const [season, setSeason] = useState("autumn");
  const [brief, setBrief] = useState("");
  const [products, setProducts] = useState<string[]>(["hoodie", "cargo", "beanie"]);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      const r = mode === "ai"
        ? await api<{ id: string }>("/api/collections/generate", { body: { name, season, brief, products } })
        : await api<{ id: string }>("/api/collections", { body: { name, season, brief: brief || null, description: null } });
      toast("Collection créée", "ok");
      router.push(`/collections/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "danger");
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={() => !busy && onClose()} title="Nouvelle collection" wide>
      <div className="mb-4 flex rounded-md border border-line-2 p-0.5">
        {([["ai", "Générée par l'IA"], ["manual", "Vide (j'ajoute mes projets)"]] as const).map(([m, l]) => (
          <button key={m} onClick={() => setMode(m)} className={cx("flex-1 rounded px-3 py-1.5 text-sm", mode === m ? "bg-panel-3 text-fg" : "text-muted")}>{l}</button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={mode === "ai" ? "Nom (facultatif, l'IA peut proposer)" : "Nom"}><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Saison"><Select value={season} onChange={(e) => setSeason(e.target.value)} options={SEASONS} /></Field>
      </div>
      <Field label="Brief de collection" className="mt-3">
        <Textarea rows={5} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Univers, cible, inspirations, ambiance, contraintes (matières recyclées, budget…)" />
      </Field>
      {mode === "ai" ? (
        <div className="mt-3">
          <p className="mb-1.5 text-[11px] uppercase tracking-[0.12em] text-muted">Produits ({products.length}/8)</p>
          <div className="flex flex-wrap gap-1.5">
            {PICKS.map((p) => {
              const n = products.filter((x) => x === p.id).length;
              return (
                <button key={p.id} onClick={() => setProducts((l) => (n ? l.filter((x) => x !== p.id) : l.length < 8 ? [...l, p.id] : l))}
                  className={cx("rounded-full border px-3 py-1 text-xs", n ? "border-accent bg-accent/10 text-accent" : "border-line-2 text-muted hover:text-fg")}>{p.label}</button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-dim">Un projet est créé par produit, avec son concept retenu (modifiable ensuite individuellement). Génération : 2 à 4 minutes.</p>
        </div>
      ) : null}
      <div className="mt-5">
        {busy ? <Working label={mode === "ai" ? "Création de la collection…" : "Création…"} hint={mode === "ai" ? "2 à 4 min" : undefined} /> : (
          <Button variant="primary" className="w-full" icon={mode === "ai" ? <Sparkles className="size-4" /> : <Plus className="size-4" />} onClick={go}
            disabled={mode === "ai" ? brief.trim().length < 10 || products.length < 2 : !name.trim()}>
            {mode === "ai" ? "Générer la collection" : "Créer"}
          </Button>
        )}
      </div>
    </Modal>
  );
}

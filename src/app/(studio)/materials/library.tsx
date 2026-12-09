"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Columns3, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import type { Material } from "@/lib/types";
import { SEASONS, seasonLabel } from "@/lib/constants";
import { TEXTURES, TEXTURE_LABELS } from "@/lib/design/spec";
import { Badge, Button, Field, Input, Modal, SectionTitle, Select, Textarea, Working, api, cx, useToast } from "@/components/ui";

type Recommendation = {
  summary: string;
  recommendations: { zone: string; materialSlug: string; materialName: string; reason: string; weightAdvice: string; confidence: "high" | "medium" | "low" }[];
  avoid: { material: string; reason: string }[];
  toConfirm: string[];
};
type Comparison = { summary: string; criteria: { criterion: string; values: { material: string; assessment: string }[] }[]; verdict: string; caveats: string[] };

const weight = (m: Material) => (m.weight_min_gsm ? `${m.weight_min_gsm}–${m.weight_max_gsm ?? "?"} g/m²` : "Non communiqué");

export function MaterialsLibrary({ materials, userId, isAdmin }: { materials: Material[]; userId: string; isAdmin: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [season, setSeason] = useState("all");
  const [open, setOpen] = useState<Material | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [recoOpen, setRecoOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const cats = useMemo(() => [...new Set(materials.map((m) => m.category))].sort(), [materials]);
  const list = materials.filter((m) =>
    (cat === "all" || m.category === cat) && (season === "all" || m.seasons.includes(season))
    && (!q.trim() || `${m.name} ${m.composition} ${m.uses.join(" ")} ${m.properties.join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]));

  async function remove(m: Material) {
    if (!confirm(`Supprimer « ${m.name} » ?`)) return;
    try { await api(`/api/materials/${m.id}`, { method: "DELETE" }); setOpen(null); router.refresh(); }
    catch (e) { toast((e as Error).message, "danger"); }
  }

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-10 lg:px-10">
      <SectionTitle eyebrow="Bibliothèque" title={<>Les <em className="text-accent">matières</em></>}>
        <div className="flex gap-2">
          <Button variant="outline" icon={<Sparkles className="size-4" />} onClick={() => setRecoOpen(true)}>Recommandation IA</Button>
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setAddOpen(true)}>Ajouter une matière</Button>
        </div>
      </SectionTitle>
      <p className="-mt-4 mb-6 max-w-3xl text-sm text-muted">
        Fiches de référence. Les grammages sont des <strong className="text-fg">fourchettes indicatives</strong> à confirmer avec le fournisseur ; « non communiqué » signifie qu'aucune valeur fiable n'est connue — l'IA ne l'invente pas.
      </p>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="relative w-72"><Search className="absolute left-3 top-2.5 size-4 text-dim" /><Input className="pl-9" placeholder="Rechercher (nom, usage, propriété)…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select className="w-48" value={cat} onChange={(e) => setCat(e.target.value)} options={[{ id: "all", label: "Toutes familles" }, ...cats.map((c) => ({ id: c, label: c }))]} />
        <Select className="w-44" value={season} onChange={(e) => setSeason(e.target.value)} options={[{ id: "all", label: "Toutes saisons" }, ...SEASONS]} />
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-dim">{picked.length ? `${picked.length} à comparer` : "Cochez 2 à 4 matières"}</span>
          <Button variant="outline" icon={<Columns3 className="size-4" />} disabled={picked.length < 2} onClick={() => setCompareOpen(true)}>Comparer</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {list.map((m) => (
          <article key={m.id} className={cx("group overflow-hidden rounded-xl border bg-panel transition-colors", picked.includes(m.id) ? "border-accent/60" : "border-line hover:border-line-2")}>
            <button onClick={() => setOpen(m)} className="block w-full text-left">
              <SwatchTile m={m} />
              <div className="p-4">
                <div className="flex items-center gap-2"><p className="font-display text-xl leading-tight">{m.name}</p>{!m.is_builtin ? <Badge>Perso</Badge> : null}</div>
                <p className="text-xs text-dim">{m.category} · {m.composition}</p>
                <p className="mt-2 text-xs text-muted">{weight(m)}</p>
                <p className="mt-2 line-clamp-2 text-xs text-muted">{m.properties.join(" · ")}</p>
              </div>
            </button>
            <label className="flex cursor-pointer items-center gap-2 border-t border-line px-4 py-2 text-xs text-muted">
              <input type="checkbox" className="accent-[#d6b98c]" checked={picked.includes(m.id)} onChange={() => toggle(m.id)} /> Comparer
            </label>
          </article>
        ))}
      </div>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""} wide>
        {open ? (
          <div className="grid gap-6 md:grid-cols-[240px_1fr]">
            <div><div className="overflow-hidden rounded-lg"><SwatchTile m={open} tall /></div>
              {(isAdmin || (!open.is_builtin && (open as Material & { created_by?: string }).created_by === userId)) && !open.is_builtin ? (
                <Button size="sm" variant="danger" className="mt-3 w-full" icon={<Trash2 className="size-4" />} onClick={() => remove(open)}>Supprimer</Button>
              ) : null}
            </div>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <Info label="Composition">{open.composition}</Info>
              <Info label="Grammage">{weight(open)}{open.weight_note ? <span className="mt-1 block text-xs text-dim">{open.weight_note}</span> : null}</Info>
              <Info label="Texture / toucher">{open.texture ?? "—"}</Info>
              <Info label="Saisons">{open.seasons.map(seasonLabel).join(", ") || "—"}</Info>
              <Info label="Propriétés"><Bullets items={open.properties} /></Info>
              <Info label="Utilisations"><Bullets items={open.uses} /></Info>
              <Info label="Avantages"><Bullets items={open.pros} /></Info>
              <Info label="Limites"><Bullets items={open.cons} /></Info>
              <Info label="Entretien">{open.care ?? "—"}</Info>
              <Info label="Impact environnemental">{open.sustainability ?? "—"}</Info>
            </dl>
          </div>
        ) : null}
      </Modal>
      <CompareDialog open={compareOpen} onClose={() => setCompareOpen(false)} materials={picked.map((id) => materials.find((m) => m.id === id)!).filter(Boolean)} />
      <RecommendDialog open={recoOpen} onClose={() => setRecoOpen(false)} materials={materials} onOpen={(m) => { setRecoOpen(false); setOpen(m); }} />
      <AddDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}

function SwatchTile({ m, tall }: { m: Material; tall?: boolean }) {
  const pat: Record<string, string> = {
    rib: "repeating-linear-gradient(90deg, rgba(0,0,0,.18) 0 2px, transparent 2px 6px)",
    twill: "repeating-linear-gradient(45deg, rgba(0,0,0,.15) 0 2px, transparent 2px 6px)",
    denim: "repeating-linear-gradient(45deg, rgba(255,255,255,.12) 0 1px, transparent 1px 4px)",
    ripstop: "repeating-linear-gradient(0deg, rgba(0,0,0,.2) 0 1px, transparent 1px 12px), repeating-linear-gradient(90deg, rgba(0,0,0,.2) 0 1px, transparent 1px 12px)",
    quilted: "repeating-linear-gradient(0deg, rgba(0,0,0,.35) 0 2px, transparent 2px 28px), linear-gradient(180deg, rgba(255,255,255,.08), rgba(0,0,0,.15))",
    knit: "repeating-linear-gradient(90deg, rgba(0,0,0,.15) 0 3px, transparent 3px 7px), repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 2px, transparent 2px 5px)",
    fleece: "radial-gradient(rgba(255,255,255,.12) 1px, transparent 1.5px)",
    reflective: "linear-gradient(110deg, rgba(255,255,255,.0) 30%, rgba(255,255,255,.55) 50%, rgba(255,255,255,0) 70%)",
    leather: "radial-gradient(rgba(0,0,0,.2) 1px, transparent 2px)",
    cordura: "repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 1px, transparent 1px 3px)",
    pique: "radial-gradient(rgba(0,0,0,.12) 1px, transparent 1.6px)",
    linen: "repeating-linear-gradient(90deg, rgba(0,0,0,.06) 0 1px, transparent 1px 3px), repeating-linear-gradient(0deg, rgba(0,0,0,.05) 0 1px, transparent 1px 4px)",
    wool: "radial-gradient(rgba(255,255,255,.08) 1px, transparent 2px)",
    jersey: "repeating-linear-gradient(90deg, rgba(0,0,0,.06) 0 1px, transparent 1px 3px)",
  };
  return <div className={cx("w-full", tall ? "aspect-square" : "h-28")} style={{ backgroundColor: m.swatch_color, backgroundImage: pat[m.pattern] ?? "none", backgroundSize: m.pattern === "fleece" || m.pattern === "leather" || m.pattern === "pique" || m.pattern === "wool" ? "5px 5px" : undefined }} />;
}
function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="mb-1 text-[10px] uppercase tracking-[0.14em] text-dim">{label}</dt><dd className="text-muted">{children}</dd></div>;
}
function Bullets({ items }: { items: string[] }) {
  return items.length ? <ul className="list-disc space-y-0.5 pl-4">{items.map((i) => <li key={i}>{i}</li>)}</ul> : <>—</>;
}

function CompareDialog({ open, onClose, materials }: { open: boolean; onClose: () => void; materials: Material[] }) {
  const toast = useToast();
  const [context, setContext] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Comparison | null>(null);
  async function analyze() {
    setBusy(true);
    try { setRes(await api<Comparison>("/api/materials/compare", { body: { ids: materials.map((m) => m.id), context } })); }
    catch (e) { toast((e as Error).message, "danger"); } finally { setBusy(false); }
  }
  const rows: [string, (m: Material) => React.ReactNode][] = [
    ["Famille", (m) => m.category], ["Composition", (m) => m.composition], ["Grammage", weight], ["Texture", (m) => m.texture ?? "—"],
    ["Propriétés", (m) => m.properties.join(", ")], ["Avantages", (m) => m.pros.join(", ")], ["Limites", (m) => m.cons.join(", ")],
    ["Saisons", (m) => m.seasons.map(seasonLabel).join(", ")], ["Entretien", (m) => m.care ?? "—"],
  ];
  return (
    <Modal open={open} onClose={() => { onClose(); setRes(null); }} title="Comparaison des matières" wide>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr><th className="w-28" />{materials.map((m) => <th key={m.id} className="px-2 pb-2 text-left font-display text-lg font-normal">{m.name}</th>)}</tr></thead>
          <tbody>{rows.map(([l, f]) => (
            <tr key={l} className="border-t border-line align-top"><td className="py-2 text-[10px] uppercase tracking-[0.12em] text-dim">{l}</td>{materials.map((m) => <td key={m.id} className="px-2 py-2 text-muted">{f(m)}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <div className="mt-5 rounded-lg border border-line p-4">
        <p className="text-sm text-fg">Analyse comparative par l'IA</p>
        <div className="mt-2 flex gap-2">
          <Input value={context} onChange={(e) => setContext(e.target.value)} placeholder="Contexte : ex. veste urbaine imperméable pour l'automne" />
          <Button variant="outline" icon={<Sparkles className="size-4" />} onClick={analyze} disabled={busy}>Analyser</Button>
        </div>
        {busy ? <div className="mt-3"><Working label="Comparaison en cours…" /></div> : null}
        {res ? (
          <div className="mt-4 space-y-4 text-sm">
            <p className="text-fg">{res.summary}</p>
            <table className="w-full text-sm">
              <tbody>{res.criteria.map((c) => (
                <tr key={c.criterion} className="border-t border-line align-top">
                  <td className="w-36 py-2 text-[11px] uppercase tracking-[0.1em] text-dim">{c.criterion}</td>
                  {c.values.map((v) => <td key={v.material} className="px-2 py-2 text-muted"><span className="text-fg">{v.material}</span> — {v.assessment}</td>)}
                </tr>
              ))}</tbody>
            </table>
            <p className="rounded-md bg-accent/10 p-3 text-accent-2">{res.verdict}</p>
            {res.caveats.length ? <ul className="list-disc pl-4 text-xs text-warn">{res.caveats.map((c) => <li key={c}>{c}</li>)}</ul> : null}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

function RecommendDialog({ open, onClose, materials, onOpen }: { open: boolean; onClose: () => void; materials: Material[]; onOpen: (m: Material) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ product: "", usage: "", season: "autumn", constraints: "" });
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Recommendation | null>(null);
  async function go() {
    setBusy(true);
    try { setRes(await api<Recommendation>("/api/materials/recommend", { body: f })); }
    catch (e) { toast((e as Error).message, "danger"); } finally { setBusy(false); }
  }
  const conf = { high: "Confiance élevée", medium: "Confiance moyenne", low: "Confiance faible" };
  return (
    <Modal open={open} onClose={onClose} title="Recommandation de matières" wide>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Produit"><Input value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })} placeholder="Parka courte matelassée oversize" /></Field>
        <Field label="Saison"><Select value={f.season} onChange={(e) => setF({ ...f, season: e.target.value })} options={SEASONS} /></Field>
        <Field label="Usage"><Input value={f.usage} onChange={(e) => setF({ ...f, usage: e.target.value })} placeholder="Ville, trajets à vélo, pluie" /></Field>
        <Field label="Contraintes"><Input value={f.constraints} onChange={(e) => setF({ ...f, constraints: e.target.value })} placeholder="Matières recyclées, budget moyen, lavable en machine" /></Field>
      </div>
      <Button className="mt-3" variant="primary" icon={<Sparkles className="size-4" />} onClick={go} disabled={busy || f.product.trim().length < 2}>Recommander</Button>
      {busy ? <div className="mt-4"><Working label="Analyse des matières…" /></div> : null}
      {res ? (
        <div className="mt-5 space-y-4 text-sm">
          <p className="text-fg">{res.summary}</p>
          <div className="space-y-2">{res.recommendations.map((r, i) => {
            const m = materials.find((x) => x.slug === r.materialSlug);
            return (
              <div key={i} className="rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-dim">{r.zone}</span>
                  {m ? <button onClick={() => onOpen(m)} className="text-accent underline-offset-2 hover:underline">{r.materialName}</button> : <span className="text-fg">{r.materialName}</span>}
                  {!m ? <Badge tone="warn">Hors bibliothèque</Badge> : null}
                  <Badge tone={r.confidence === "high" ? "ok" : r.confidence === "medium" ? "accent" : "warn"}>{conf[r.confidence]}</Badge>
                </div>
                <p className="mt-1 text-muted">{r.reason}</p>
                <p className="mt-1 text-xs text-dim">Grammage : {r.weightAdvice}</p>
              </div>
            );
          })}</div>
          {res.avoid.length ? <div><p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-dim">À éviter</p><ul className="list-disc pl-4 text-muted">{res.avoid.map((a) => <li key={a.material}><span className="text-fg">{a.material}</span> — {a.reason}</li>)}</ul></div> : null}
          {res.toConfirm.length ? <div className="rounded-md border border-warn/30 bg-warn/5 p-3 text-xs text-warn"><p className="mb-1">À confirmer avec un fournisseur :</p><ul className="list-disc pl-4">{res.toConfirm.map((t) => <li key={t}>{t}</li>)}</ul></div> : null}
        </div>
      ) : null}
    </Modal>
  );
}

function AddDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const empty = { name: "", category: "", composition: "", wmin: "", wmax: "", weight_note: "", texture: "", properties: "", pros: "", cons: "", uses: "", care: "", sustainability: "", swatch_color: "#6b6b70", pattern: "solid", seasons: [] as string[] };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const lines = (s: string) => s.split(/\n|;/).map((x) => x.trim()).filter(Boolean);
  async function save() {
    setBusy(true);
    try {
      await api("/api/materials", { body: {
        name: f.name, category: f.category, composition: f.composition,
        weight_min_gsm: f.wmin ? Number(f.wmin) : null, weight_max_gsm: f.wmax ? Number(f.wmax) : null, weight_note: f.weight_note || null,
        texture: f.texture || null, properties: lines(f.properties), pros: lines(f.pros), cons: lines(f.cons), uses: lines(f.uses),
        seasons: f.seasons, care: f.care || null, sustainability: f.sustainability || null, swatch_color: f.swatch_color, pattern: f.pattern,
      } });
      toast("Matière ajoutée", "ok");
      setF(empty);
      onClose();
      router.refresh();
    } catch (e) { toast((e as Error).message, "danger"); } finally { setBusy(false); }
  }
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={open} onClose={onClose} title="Nouvelle matière" wide>
      <p className="mb-4 text-sm text-muted">Renseignez uniquement ce que vous savez (fiche fournisseur, échantillon). Laissez vide ce qui n'est pas connu.</p>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Nom"><Input value={f.name} onChange={set("name")} /></Field>
        <Field label="Famille"><Input value={f.category} onChange={set("category")} placeholder="Chaîne et trame, Maille…" /></Field>
        <Field label="Composition"><Input value={f.composition} onChange={set("composition")} placeholder="80 % coton, 20 % polyester" /></Field>
        <Field label="Grammage min (g/m²)"><Input type="number" value={f.wmin} onChange={set("wmin")} /></Field>
        <Field label="Grammage max (g/m²)"><Input type="number" value={f.wmax} onChange={set("wmax")} /></Field>
        <Field label="Source du grammage"><Input value={f.weight_note} onChange={set("weight_note")} placeholder="Fiche fournisseur réf. …" /></Field>
        <Field label="Rendu dans l'éditeur"><Select value={f.pattern} onChange={set("pattern")} options={TEXTURES.map((t) => ({ id: t, label: TEXTURE_LABELS[t] }))} /></Field>
        <Field label="Couleur d'échantillon"><input type="color" value={f.swatch_color} onChange={set("swatch_color")} className="h-9 w-full rounded-md border border-line-2 bg-panel-2" /></Field>
        <Field label="Texture / toucher"><Input value={f.texture} onChange={set("texture")} /></Field>
        <Field label="Propriétés (une par ligne)"><Textarea rows={3} value={f.properties} onChange={set("properties")} /></Field>
        <Field label="Avantages"><Textarea rows={3} value={f.pros} onChange={set("pros")} /></Field>
        <Field label="Limites"><Textarea rows={3} value={f.cons} onChange={set("cons")} /></Field>
        <Field label="Utilisations"><Textarea rows={3} value={f.uses} onChange={set("uses")} /></Field>
        <Field label="Entretien"><Textarea rows={3} value={f.care} onChange={set("care")} /></Field>
        <Field label="Impact environnemental"><Textarea rows={3} value={f.sustainability} onChange={set("sustainability")} /></Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {SEASONS.map((s) => (
          <button key={s.id} onClick={() => setF({ ...f, seasons: f.seasons.includes(s.id) ? f.seasons.filter((x) => x !== s.id) : [...f.seasons, s.id] })}
            className={cx("rounded-full border px-3 py-1 text-xs", f.seasons.includes(s.id) ? "border-accent bg-accent/10 text-accent" : "border-line-2 text-muted")}>{s.label}</button>
        ))}
      </div>
      <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" loading={busy} onClick={save} disabled={!f.name || !f.category || !f.composition}>Ajouter</Button></div>
    </Modal>
  );
}

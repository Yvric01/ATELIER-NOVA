"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FileDown, FileText, RefreshCcw, Save, Sparkles, Trash2 } from "lucide-react";
import type { TechPack } from "@/lib/ai/schemas";
import type { DesignSpec } from "@/lib/design/spec";
import { renderSpecSvg } from "@/lib/design/renderer";
import { describeSpec } from "@/lib/design/describe";
import { Flat } from "@/components/flat";
import { EditableList, EditableTable, STATUS_META } from "@/components/editable";
import { Button, Card, Empty, Input, Textarea, Working, api, cx, useToast } from "@/components/ui";
import { download, slugify, svgToPngDataUrl, toDataUrls } from "@/components/svg-export";
import { uploadAsset } from "@/components/project/upload";

type Pack = { id: string; version_id: string | null; created_at: string; updated_at: string; content: TechPack; spec: DesignSpec };

export function TechpackView({ project, editable, pack, conceptTitle, packs, versions, targetVersion, logos }: {
  project: { id: string; name: string; category: string; season: string; status: string };
  editable: boolean; pack: Pack | null; conceptTitle: string | null;
  packs: { id: string; created_at: string; version: number | null }[];
  versions: { id: string; version_number: number; label: string | null }[];
  targetVersion: string | null; logos: Record<string, string>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [tp, setTp] = useState<TechPack | null>(pack?.content ?? null);
  const [busy, setBusy] = useState<null | "gen" | "save" | "pdf">(null);
  const [genVersion, setGenVersion] = useState<string>(targetVersion ?? versions[0]?.id ?? "");
  const dirty = useMemo(() => JSON.stringify(tp) !== JSON.stringify(pack?.content ?? null), [tp, pack]);
  const set = <K extends keyof TechPack>(k: K, v: TechPack[K]) => setTp((t) => (t ? { ...t, [k]: v } : t));
  const version = versions.find((v) => v.id === pack?.version_id);

  async function generate() {
    setBusy("gen");
    try {
      const r = await api<{ id: string }>(`/api/projects/${project.id}/techpack`, { body: { versionId: genVersion || null } });
      toast("Dossier technique généré", "ok");
      router.replace(`/projects/${project.id}/techpack?tp=${r.id}`);
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(null);
    }
  }
  async function save() {
    if (!pack || !tp) return;
    setBusy("save");
    try {
      await api(`/api/projects/${project.id}/techpack/${pack.id}`, { method: "PATCH", body: { content: tp } });
      toast("Dossier enregistré", "ok");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(null);
    }
  }
  async function remove() {
    if (!pack || !confirm("Supprimer ce dossier technique ?")) return;
    await api(`/api/projects/${project.id}/techpack/${pack.id}`, { method: "DELETE" }).catch((e) => toast((e as Error).message, "danger"));
    router.replace(`/projects/${project.id}/techpack`);
    router.refresh();
  }
  async function exportPdf() {
    if (!pack || !tp) return;
    setBusy("pdf");
    try {
      const assets = await toDataUrls(logos);
      const [front, back] = await Promise.all((["front", "back"] as const).map((v) =>
        svgToPngDataUrl(renderSpecSvg(pack.spec, v, { idPrefix: `pdf${v}`, assets, background: "#ffffff", shadow: false }), 1100)));
      const { buildTechpackPdf } = await import("@/components/techpack-pdf");
      const blob = await buildTechpackPdf({
        project, conceptTitle, versionLabel: version ? `Version ${version.version_number}${version.label ? ` — ${version.label}` : ""}` : null,
        tp, spec: pack.spec, front, back,
      });
      const name = `${slugify(project.name)}-dossier-technique-${tp.styleNumber ? slugify(tp.styleNumber) : "v"}.pdf`;
      download(blob, name);
      if (editable) {
        await uploadAsset(project.id, new File([blob], name, { type: "application/pdf" }), "export", {
          caption: `Dossier technique ${tp.styleNumber}${version ? ` — V${version.version_number}` : ""}`, versionId: pack.version_id,
        }).catch(() => null);
      }
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(null);
    }
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Préparation fabrication</p>
        <h2 className="font-display text-3xl">Dossier technique</h2>
        <p className="max-w-2xl text-sm text-muted">Base de discussion avec un atelier : chaque donnée porte un statut. Rien n'est présenté comme un patron industriel prêt à produire.</p>
      </div>
      {editable ? (
        <div className="flex flex-wrap items-center gap-2">
          <select value={genVersion} onChange={(e) => setGenVersion(e.target.value)} className="h-9 rounded-md border border-line-2 bg-panel-2 px-2 text-sm">
            {versions.map((v) => <option key={v.id} value={v.id}>Version {v.version_number}{v.label ? ` — ${v.label}` : ""}</option>)}
            <option value="">Spec de travail (concept retenu)</option>
          </select>
          <Button variant={pack ? "outline" : "primary"} icon={pack ? <RefreshCcw className="size-4" /> : <Sparkles className="size-4" />} onClick={generate} disabled={busy !== null}>
            {pack ? "Nouveau dossier" : "Générer le dossier"}
          </Button>
        </div>
      ) : null}
    </div>
  );

  if (busy === "gen") return <div className="mx-auto max-w-[1300px] space-y-6 px-6 py-8 lg:px-8">{header}<Working label="Rédaction du dossier technique…" hint="1 à 3 min" /></div>;
  if (!pack || !tp) {
    return (
      <div className="mx-auto max-w-[1300px] space-y-8 px-6 py-8 lg:px-8">
        {header}
        <Empty icon={<FileText className="size-8" />} title="Aucun dossier technique">
          Enregistrez une version dans l'éditeur (ou sélectionnez un concept), puis générez le dossier : pièces, matières, coutures, fournitures, mesures, montage, nomenclature et points à confirmer.
        </Empty>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1300px] space-y-6 px-6 py-8 lg:px-8">
      {header}
      <div className="sticky top-[118px] z-20 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-panel/95 px-4 py-2 backdrop-blur">
        <select value={pack.id} onChange={(e) => router.push(`/projects/${project.id}/techpack?tp=${e.target.value}`)} className="h-8 rounded-md border border-line-2 bg-panel-2 px-2 text-xs">
          {packs.map((p) => <option key={p.id} value={p.id}>{new Date(p.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}{p.version ? ` — V${p.version}` : ""}</option>)}
        </select>
        <span className="flex gap-2 text-[11px]">
          {Object.entries(STATUS_META).map(([k, m]) => <span key={k} className={cx("rounded-full border px-2 py-0.5", m.cls)}>{m.label}</span>)}
        </span>
        <div className="ml-auto flex gap-2">
          {editable ? <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={remove} title="Supprimer ce dossier" /> : null}
          {editable ? <Button size="sm" variant="outline" icon={<Save className="size-4" />} disabled={!dirty} loading={busy === "save"} onClick={save}>Enregistrer</Button> : null}
          <Button size="sm" variant="primary" icon={<FileDown className="size-4" />} loading={busy === "pdf"} onClick={exportPdf} disabled={dirty} title={dirty ? "Enregistrez d'abord vos modifications" : undefined}>Exporter en PDF</Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <Card className="p-4">
          <div className="board grid grid-cols-2 gap-2 rounded-lg p-3">
            <Flat spec={pack.spec} view="front" idPrefix="tpf" opts={{ assets: logos }} />
            <Flat spec={pack.spec} view="back" idPrefix="tpb" opts={{ assets: logos }} />
          </div>
          <ul className="mt-3 list-disc space-y-0.5 pl-4 text-xs text-muted">{describeSpec(pack.spec).map((d) => <li key={d}>{d}</li>)}</ul>
        </Card>
        <Card className="space-y-3 p-5">
          <div className="flex items-center gap-3">
            <span className="text-[11px] uppercase tracking-[0.14em] text-dim">Référence</span>
            <Input className="max-w-xs" disabled={!editable} value={tp.styleNumber} onChange={(e) => set("styleNumber", e.target.value)} />
          </div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-dim">Présentation</p>
          <Textarea rows={7} disabled={!editable} value={tp.productOverview} onChange={(e) => set("productOverview", e.target.value)} />
          <p className="text-xs text-dim">Généré le {new Date(pack.created_at).toLocaleString("fr-FR")}{conceptTitle ? ` · concept « ${conceptTitle} »` : ""}{version ? ` · version ${version.version_number}` : ""}</p>
        </Card>
      </div>

      <Section title="Pièces"><EditableTable editable={editable} rows={tp.parts} onChange={(v) => set("parts", v)} blank={{ part: "", description: "", material: "", color: "", status: "to_confirm" as const }}
        columns={[{ key: "part", label: "Pièce", width: "16%" }, { key: "description", label: "Description" }, { key: "material", label: "Matière", width: "20%" }, { key: "color", label: "Couleur", width: "12%" }]} /></Section>
      <Section title="Matières"><EditableTable editable={editable} rows={tp.materials} onChange={(v) => set("materials", v)} blank={{ name: "", composition: "", weight: "à définir", usage: "", supplierRef: "à définir", status: "to_confirm" as const }}
        columns={[{ key: "name", label: "Matière", width: "16%" }, { key: "composition", label: "Composition", width: "18%" }, { key: "weight", label: "Grammage", width: "16%" }, { key: "usage", label: "Usage" }, { key: "supplierRef", label: "Réf. fournisseur", width: "14%" }]} /></Section>
      <Section title="Couleurs">
        <div className="mb-2 flex flex-wrap gap-3">{tp.colors.map((c, i) => <span key={i} className="flex items-center gap-2 text-xs text-muted"><span className="size-4 rounded-full ring-1 ring-white/20" style={{ background: c.hex }} />{c.name}</span>)}</div>
        <EditableTable editable={editable} rows={tp.colors} onChange={(v) => set("colors", v)} blank={{ name: "", hex: "#000000", pantoneHint: "à définir", usage: "" }}
          columns={[{ key: "name", label: "Nom", width: "20%" }, { key: "hex", label: "Hex", width: "12%" }, { key: "pantoneHint", label: "Pantone (à valider)", width: "24%" }, { key: "usage", label: "Usage" }]} />
      </Section>
      <Section title="Coutures"><EditableTable editable={editable} rows={tp.seams} onChange={(v) => set("seams", v)} blank={{ location: "", type: "", spec: "", status: "to_confirm" as const }}
        columns={[{ key: "location", label: "Emplacement", width: "22%" }, { key: "type", label: "Type", width: "22%" }, { key: "spec", label: "Spécification" }]} /></Section>
      <Section title="Fermetures & fournitures"><EditableTable editable={editable} rows={tp.trims} onChange={(v) => set("trims", v)} blank={{ item: "", description: "", quantity: "", placement: "", status: "to_confirm" as const }}
        columns={[{ key: "item", label: "Article", width: "18%" }, { key: "description", label: "Description" }, { key: "quantity", label: "Qté", width: "8%" }, { key: "placement", label: "Placement", width: "22%" }]} /></Section>

      <Section title={`Tableau de mesures (${tp.measurements.unit}) — base ${tp.measurements.baseSize}`}>
        <MeasureTable tp={tp} editable={editable} onChange={(m) => set("measurements", m)} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Instructions de fabrication"><EditableList ordered editable={editable} items={tp.constructionSteps} onChange={(v) => set("constructionSteps", v)} /></Section>
        <Section title="Points à confirmer avec le fabricant"><EditableList editable={editable} items={tp.toConfirmWithManufacturer} onChange={(v) => set("toConfirmWithManufacturer", v)} /></Section>
      </div>
      <Section title="Nomenclature (BOM)"><EditableTable editable={editable} rows={tp.bom} onChange={(v) => set("bom", v)} blank={{ component: "", description: "", quantity: "", unit: "", status: "to_confirm" as const }}
        columns={[{ key: "component", label: "Composant", width: "20%" }, { key: "description", label: "Description" }, { key: "quantity", label: "Qté", width: "8%" }, { key: "unit", label: "Unité", width: "12%" }]} /></Section>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Étiquetage"><EditableList editable={editable} items={tp.labeling} onChange={(v) => set("labeling", v)} /></Section>
        <Section title="Contrôles qualité"><EditableList editable={editable} items={tp.qualityChecks} onChange={(v) => set("qualityChecks", v)} /></Section>
        <Section title="Avertissements"><EditableList editable={editable} items={tp.disclaimers} onChange={(v) => set("disclaimers", v)} /></Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h3 className="mb-3 font-display text-xl">{title}</h3>
      {children}
    </Card>
  );
}

function MeasureTable({ tp, editable, onChange }: { tp: TechPack; editable: boolean; onChange: (m: TechPack["measurements"]) => void }) {
  const m = tp.measurements;
  const setPoint = (i: number, patch: Partial<TechPack["measurements"]["points"][number]>) =>
    onChange({ ...m, points: m.points.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const cell = "w-full rounded border border-transparent bg-transparent px-1 py-1 text-[13px] focus:border-accent/50 focus:bg-panel-2 focus:outline-none";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left">
        <thead>
          <tr className="border-b border-line text-[10px] uppercase tracking-[0.12em] text-dim">
            <th className="w-12 px-1 py-2 font-normal">Code</th>
            <th className="px-1 py-2 font-normal">Point de mesure</th>
            {m.sizes.map((s) => <th key={s} className={cx("w-16 px-1 py-2 text-center font-normal", s === m.baseSize && "text-accent")}>{s}</th>)}
            <th className="w-20 px-1 py-2 font-normal">Tolérance</th>
          </tr>
        </thead>
        <tbody>
          {m.points.map((p, i) => (
            <tr key={i} className="border-b border-line/60">
              <td><input disabled={!editable} className={cell} value={p.code} onChange={(e) => setPoint(i, { code: e.target.value })} /></td>
              <td title={p.howToMeasure}><input disabled={!editable} className={cell} value={p.name} onChange={(e) => setPoint(i, { name: e.target.value })} /></td>
              {m.sizes.map((_, k) => (
                <td key={k}><input disabled={!editable} className={cx(cell, "text-center font-mono")} value={p.values[k] ?? ""}
                  onChange={(e) => setPoint(i, { values: m.sizes.map((__, x) => (x === k ? e.target.value : p.values[x] ?? "")) })} /></td>
              ))}
              <td><input disabled={!editable} className={cell} value={p.tolerance} onChange={(e) => setPoint(i, { tolerance: e.target.value })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 rounded-md border border-warn/30 bg-warn/5 p-3 text-xs text-warn">{m.note}</p>
      <details className="mt-3 text-xs text-muted">
        <summary className="cursor-pointer">Méthode de mesure</summary>
        <ul className="mt-2 space-y-1">{m.points.map((p, i) => <li key={i}><span className="text-fg">{p.code} — {p.name}</span> : {p.howToMeasure}</li>)}</ul>
      </details>
    </div>
  );
}

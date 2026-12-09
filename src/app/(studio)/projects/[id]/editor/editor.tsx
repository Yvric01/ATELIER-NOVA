"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera, Copy, Download, Eye, Layers3, Minus, Plus, Redo2, RotateCcw, Save, Trash2, Undo2, ZoomIn, ZoomOut,
} from "lucide-react";
import type { Material, PaletteColor } from "@/lib/types";
import {
  CATEGORY_IDS, COMPONENT_LABELS, COMPONENT_TYPES, FINISHES, FINISH_LABELS, PLACEMENTS_BY_FAMILY, PLACEMENT_LABELS,
  POCKET_STYLES, POCKET_STYLE_LABELS, PRINTS, PRINT_LABELS, TEXTURES, TEXTURE_LABELS, ZONE_LABELS,
  type CategoryId, type ComponentType, type DesignComponent, type DesignSpec, type Placement, type ZoneId, type ZoneStyle,
} from "@/lib/design/spec";
import { familyOf, makeComponent, newComponentId, normalizeSpec } from "@/lib/design/defaults";
import { availablePlacements, renderSpecSvg, type View } from "@/lib/design/renderer";
import { FIT_LABELS, PARAM_FIELDS } from "@/lib/design/describe";
import { categoryLabel } from "@/lib/constants";
import { Badge, Button, Field, Input, Modal, Select, Textarea, Working, api, cx, useToast } from "@/components/ui";
import { useHistory } from "@/components/editor/use-history";
import { ColorPicker } from "@/components/editor/color";
import { download, slugify, svgToPngBlob, svgToPngDataUrl, toDataUrls } from "@/components/svg-export";
import { uploadAsset } from "@/components/project/upload";

type Sel = { kind: "zone"; id: ZoneId } | { kind: "component"; id: string } | null;
type Base = { kind: "version" | "concept" | "blank"; id: string | null; label: string; conceptId: string | null; spec: DesignSpec };
const TEXT_TYPES: ComponentType[] = ["logo_text", "embroidery", "print_graphic", "patch", "label"];

export function Editor({ project, editable, base, palette, materials, logos, sources, imageProvider }: {
  project: { id: string; name: string };
  editable: boolean;
  base: Base;
  palette: PaletteColor[];
  materials: Material[];
  logos: { id: string; url: string; caption: string | null }[];
  sources: { concepts: { id: string; title: string }[]; versions: { id: string; n: number; label: string | null }[] };
  imageProvider: { provider: string; configured: boolean; model: string };
}) {
  const router = useRouter();
  const toast = useToast();
  const h = useHistory<DesignSpec>(base.spec);
  const spec = h.value;
  const [sel, setSel] = useState<Sel>(null);
  const [mode, setMode] = useState<View | "both">("both");
  const [zoom, setZoom] = useState(1);
  const [tab, setTab] = useState<"props" | "shape" | "finish">("props");
  const [recent, setRecent] = useState<string[]>([]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [renderOpen, setRenderOpen] = useState(false);
  const [restored, setRestored] = useState(false);
  const [logoData, setLogoData] = useState<Record<string, string>>({});
  const family = familyOf(spec.category);
  const draftKey = `nova:draft:${project.id}:${base.kind}:${base.id ?? "blank"}`;
  const baseJson = useMemo(() => JSON.stringify(base.spec), [base.spec]);
  const dirty = useMemo(() => JSON.stringify(spec) !== baseJson, [spec, baseJson]);

  // Logos en data: URL (indispensable pour les exports PNG/PDF)
  const logoUrls = useMemo(() => Object.fromEntries(logos.map((l) => [l.id, l.url])), [logos]);
  useEffect(() => {
    let alive = true;
    toDataUrls(logoUrls).then((d) => alive && setLogoData(d));
    return () => { alive = false; };
  }, [logoUrls]);
  const assets = useMemo(() => ({ ...logoUrls, ...logoData }), [logoUrls, logoData]);

  // Brouillon local : restauration au chargement, sauvegarde continue
  const { reset } = h;
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw && raw !== baseJson) {
        // Synchronisation avec un stockage externe (localStorage), impossible pendant le rendu serveur
        /* eslint-disable react-hooks/set-state-in-effect */
        reset(normalizeSpec(JSON.parse(raw)));
        setRestored(true);
        /* eslint-enable react-hooks/set-state-in-effect */
      }
    } catch { /* brouillon illisible ignoré */ }
  }, [draftKey, baseJson, reset]);
  useEffect(() => {
    if (!editable) return;
    const t = setTimeout(() => {
      if (dirty) localStorage.setItem(draftKey, JSON.stringify(spec));
      else localStorage.removeItem(draftKey);
    }, 400);
    return () => clearTimeout(t);
  }, [spec, dirty, draftKey, editable]);
  useEffect(() => {
    if (!dirty || !editable) return;
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", fn);
    return () => window.removeEventListener("beforeunload", fn);
  }, [dirty, editable]);

  /** Sélectionne ; si l'élément n'est visible que sur l'autre vue, bascule la vue. */
  function select(next: Sel) {
    setSel(next);
    setTab("props");
    if (next?.kind === "component") {
      const c = spec.components.find((x) => x.id === next.id);
      if (c && mode !== "both" && c.view !== mode) setMode(c.view);
    }
  }

  // ------------------------------------------------------------------ mutations
  const update = useCallback((fn: (s: DesignSpec) => DesignSpec, group?: string) => {
    if (!editable) return;
    h.set((s) => normalizeSpec(fn(structuredClone(s))), group);
  }, [editable, h]);

  const pushRecent = (hex: string) => setRecent((r) => [hex, ...r.filter((x) => x !== hex)].slice(0, 10));
  const setZone = (zone: ZoneId, patch: Partial<ZoneStyle>, group?: string) =>
    update((s) => ({ ...s, zones: s.zones.map((z) => (z.zone === zone ? { ...z, ...patch } : z)) }), group);
  const setComp = (id: string, patch: Partial<DesignComponent>, group?: string) =>
    update((s) => ({ ...s, components: s.components.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), group);
  const setParam = (key: string, value: unknown) =>
    update((s) => ({ ...s, [family]: { ...(s[family] as object), [key]: value } }));

  function placementsFor(view: View): Placement[] {
    const avail = new Set(availablePlacements(spec, view));
    return PLACEMENTS_BY_FAMILY[family][view].filter((p) => avail.has(p));
  }

  function addComponent(type: ComponentType) {
    const view: View = mode === "back" ? "back" : "front";
    const places = placementsFor(view);
    const used = new Set(spec.components.filter((c) => c.view === view).map((c) => c.placement));
    const placement = places.find((p) => !used.has(p)) ?? places[0];
    if (!placement) return toast("Aucun emplacement disponible sur cette vue", "danger");
    const id = newComponentId(spec.components);
    const body = spec.zones[0]?.color ?? "#2b2b2e";
    const c = makeComponent(id, type, placement, view, type === "pocket" ? body : "#ece9e2", type === "pocket" ? "patch" : null);
    if (TEXT_TYPES.includes(type)) c.text = type === "label" ? "NOVA" : "ATELIER";
    if (type === "logo_image") c.assetId = logos[0]?.id ?? null;
    update((s) => ({ ...s, components: [...s.components, c] }));
    select({ kind: "component", id });
  }
  function duplicateComponent(id: string) {
    const c = spec.components.find((x) => x.id === id);
    if (!c) return;
    const places = placementsFor(c.view);
    const used = new Set(spec.components.filter((x) => x.view === c.view).map((x) => x.placement));
    const nid = newComponentId(spec.components);
    update((s) => ({ ...s, components: [...s.components, { ...c, id: nid, placement: places.find((p) => !used.has(p)) ?? c.placement }] }));
    setSel({ kind: "component", id: nid });
  }
  const removeComponent = useCallback((id: string) => {
    update((s) => ({ ...s, components: s.components.filter((c) => c.id !== id) }));
    setSel(null);
  }, [update]);

  // ------------------------------------------------------------------ clavier
  const { undo, redo } = h;
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      else if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); if (editable) setSaveOpen(true); }
      else if ((e.key === "Delete" || e.key === "Backspace") && sel?.kind === "component") { e.preventDefault(); removeComponent(sel.id); }
      else if (e.key === "Escape") setSel(null);
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [undo, redo, sel, removeComponent, editable]);

  // ------------------------------------------------------------------ canevas
  function onCanvasClick(e: React.MouseEvent, view: View) {
    const el = (e.target as Element).closest("[data-component],[data-zone]");
    if (!el) return setSel(null);
    const comp = el.getAttribute("data-component");
    if (comp) select({ kind: "component", id: comp });
    else select({ kind: "zone", id: el.getAttribute("data-zone") as ZoneId });
    void view;
  }
  const svgFor = useCallback((view: View, forExport = false) =>
    renderSpecSvg(spec, view, {
      idPrefix: `ed${view}${forExport ? "x" : ""}`,
      selected: forExport ? null : sel,
      assets,
      background: forExport ? "#ffffff" : null,
      interactive: !forExport,
    }), [spec, sel, assets]);

  const selectedComp = sel?.kind === "component" ? spec.components.find((c) => c.id === sel.id) ?? null : null;
  const selectedZone = sel?.kind === "zone" ? spec.zones.find((z) => z.zone === sel.id) ?? null : null;

  async function exportImage(kind: "png" | "svg") {
    const views: View[] = mode === "both" ? ["front", "back"] : [mode];
    for (const v of views) {
      const svg = svgFor(v, true);
      const name = `${slugify(project.name)}-${v === "front" ? "face" : "dos"}`;
      if (kind === "svg") download(new Blob([svg], { type: "image/svg+xml" }), `${name}.svg`);
      else download(await svgToPngBlob(svg, 1760), `${name}.png`);
    }
  }

  const views: View[] = mode === "both" ? ["front", "back"] : [mode];
  const paletteOpts = palette.map((p) => ({ hex: p.hex, name: p.name }));

  return (
    <div className="flex h-[calc(100vh-118px)] min-h-[620px] flex-col">
      {/* Barre d'outils */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-panel/60 px-4 py-2">
        <SourcePicker project={project.id} base={base} sources={sources} />
        <span className="mx-1 h-5 w-px bg-line-2" />
        <Button size="sm" variant="ghost" icon={<Undo2 className="size-4" />} onClick={h.undo} disabled={!h.canUndo || !editable} title="Annuler (Ctrl+Z)" />
        <Button size="sm" variant="ghost" icon={<Redo2 className="size-4" />} onClick={h.redo} disabled={!h.canRedo || !editable} title="Rétablir (Ctrl+Maj+Z)" />
        <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} disabled={!dirty || !editable} title="Revenir au point de départ"
          onClick={() => confirm("Abandonner toutes les modifications non enregistrées ?") && (h.reset(base.spec), localStorage.removeItem(draftKey), setRestored(false))} />
        <span className="mx-1 h-5 w-px bg-line-2" />
        <div className="flex rounded-md border border-line-2 p-0.5">
          {([["front", "Face"], ["back", "Dos"], ["both", "Face + dos"]] as const).map(([m, l]) => (
            <button key={m} onClick={() => setMode(m)} className={cx("rounded px-2.5 py-1 text-xs", mode === m ? "bg-panel-3 text-fg" : "text-muted hover:text-fg")}>{l}</button>
          ))}
        </div>
        <Button size="sm" variant="ghost" icon={<ZoomOut className="size-4" />} onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))} title="Zoom arrière" />
        <span className="w-10 text-center font-mono text-xs text-muted">{Math.round(zoom * 100)}%</span>
        <Button size="sm" variant="ghost" icon={<ZoomIn className="size-4" />} onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))} title="Zoom avant" />
        <div className="ml-auto flex items-center gap-2">
          {dirty ? <Badge tone="warn">Non enregistré</Badge> : <Badge tone="ok">À jour</Badge>}
          <Button size="sm" variant="ghost" icon={<Download className="size-4" />} onClick={() => exportImage("png")} title="Exporter en PNG">PNG</Button>
          <Button size="sm" variant="ghost" onClick={() => exportImage("svg")} title="Exporter en SVG vectoriel">SVG</Button>
          {editable ? <Button size="sm" variant="outline" icon={<Camera className="size-4" />} onClick={() => setRenderOpen(true)}>Rendu photo IA</Button> : null}
          {editable ? <Button size="sm" variant="primary" icon={<Save className="size-4" />} onClick={() => setSaveOpen(true)}>Enregistrer la version</Button> : null}
        </div>
      </div>

      {restored ? (
        <div className="flex items-center gap-3 border-b border-warn/30 bg-warn/5 px-4 py-1.5 text-xs text-warn">
          Brouillon non enregistré restauré depuis ce navigateur.
          <button className="underline" onClick={() => { h.reset(base.spec); localStorage.removeItem(draftKey); setRestored(false); }}>Repartir de « {base.label} »</button>
        </div>
      ) : null}
      {!editable ? <div className="border-b border-line bg-panel-2 px-4 py-1.5 text-xs text-muted">Lecture seule : vos droits sur ce projet ne permettent pas la modification.</div> : null}

      <div className="flex min-h-0 flex-1">
        {/* Calques */}
        <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-line bg-[#0d0d0f] p-3 md:block">
          <p className="mb-2 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-dim"><Layers3 className="size-3.5" /> Zones</p>
          <div className="space-y-0.5">
            {spec.zones.map((z) => (
              <button key={z.zone} onClick={() => select({ kind: "zone", id: z.zone })}
                className={cx("flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px]", sel?.kind === "zone" && sel.id === z.zone ? "bg-panel-3 text-fg" : "text-muted hover:bg-panel-2 hover:text-fg")}>
                <span className="size-4 shrink-0 rounded-sm ring-1 ring-white/15" style={{ background: z.color }} />
                <span className="min-w-0 flex-1 truncate">{ZONE_LABELS[z.zone]}</span>
                <span className="truncate text-[10px] text-dim">{TEXTURE_LABELS[z.texture]}</span>
              </button>
            ))}
          </div>
          <p className="mb-2 mt-5 text-[10px] uppercase tracking-[0.16em] text-dim">Éléments ({spec.components.length})</p>
          <div className="space-y-0.5">
            {spec.components.map((c) => (
              <button key={c.id} onClick={() => select({ kind: "component", id: c.id })}
                className={cx("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px]", sel?.kind === "component" && sel.id === c.id ? "bg-panel-3 text-fg" : "text-muted hover:bg-panel-2 hover:text-fg")}>
                <span className="size-2.5 shrink-0 rounded-full ring-1 ring-white/20" style={{ background: c.color }} />
                <span className="min-w-0 flex-1 truncate">{COMPONENT_LABELS[c.type]}{c.text ? ` « ${c.text} »` : ""}</span>
                <span className="shrink-0 text-[10px] text-dim">{c.view === "front" ? "F" : "D"}</span>
              </button>
            ))}
            {!spec.components.length ? <p className="px-2 text-xs text-dim">Aucun élément.</p> : null}
          </div>
          {editable ? (
            <div className="mt-4">
              <p className="mb-1.5 text-[10px] uppercase tracking-[0.16em] text-dim">Ajouter</p>
              <div className="grid grid-cols-2 gap-1">
                {COMPONENT_TYPES.filter((t) => t !== "logo_image" || logos.length).map((t) => (
                  <button key={t} onClick={() => addComponent(t)} className="flex items-center gap-1 rounded border border-line px-1.5 py-1 text-left text-[11px] text-muted hover:border-accent/50 hover:text-fg">
                    <Plus className="size-3 shrink-0" /> <span className="truncate">{COMPONENT_LABELS[t]}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </aside>

        {/* Canevas */}
        <section className="board-plain relative min-w-0 flex-1 overflow-auto" onClick={(e) => e.target === e.currentTarget && setSel(null)}>
          <div className="flex min-h-full items-center justify-center p-8" style={{ minWidth: `${zoom * 100}%` }} onClick={(e) => e.target === e.currentTarget && setSel(null)}>
            <div className={cx("grid gap-6", views.length === 2 ? "grid-cols-2" : "grid-cols-1")} style={{ width: `${(views.length === 2 ? 880 : 520) * zoom}px` }}>
              {views.map((v) => (
                <figure key={v} className="relative">
                  <div className="nv-canvas nv-flat aspect-[440/520] w-full" onClick={(e) => onCanvasClick(e, v)} dangerouslySetInnerHTML={{ __html: svgFor(v) }} />
                  <figcaption className="mt-1 text-center text-[10px] uppercase tracking-[0.25em] text-[#6b675e]">{v === "front" ? "Face" : "Dos"}</figcaption>
                </figure>
              ))}
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 text-[11px] text-[#6b675e]">
            Cliquez une zone ou un élément pour le personnaliser · Ctrl+Z / Ctrl+Maj+Z · Suppr pour retirer un élément
          </div>
        </section>

        {/* Inspecteur */}
        <aside className="w-[340px] shrink-0 overflow-y-auto border-l border-line bg-[#0d0d0f]">
          <div className="sticky top-0 z-10 flex border-b border-line bg-[#0d0d0f]">
            {([["props", "Sélection"], ["shape", "Forme"], ["finish", "Finitions"]] as const).map(([t, l]) => (
              <button key={t} onClick={() => setTab(t)} className={cx("flex-1 py-2.5 text-xs", tab === t ? "border-b border-accent text-fg" : "text-muted hover:text-fg")}>{l}</button>
            ))}
          </div>
          <fieldset disabled={!editable} className="space-y-5 p-4">
            {tab === "props" && selectedZone ? (
              <ZonePanel zone={selectedZone} materials={materials} palette={paletteOpts} recent={recent}
                onChange={(p, g) => setZone(selectedZone.zone, p, g)} onColorDone={pushRecent}
                onApplyAll={() => update((s) => ({ ...s, zones: s.zones.map((z) => ({ ...z, color: selectedZone.color })) }))} />
            ) : null}
            {tab === "props" && selectedComp ? (
              <ComponentPanel comp={selectedComp} family={family} placements={placementsFor(selectedComp.view)} otherPlacements={placementsFor(selectedComp.view === "front" ? "back" : "front")}
                palette={paletteOpts} recent={recent} logos={logos} projectId={project.id}
                onChange={(p, g) => setComp(selectedComp.id, p, g)} onColorDone={pushRecent}
                onDuplicate={() => duplicateComponent(selectedComp.id)} onRemove={() => removeComponent(selectedComp.id)}
                onLogoUploaded={() => router.refresh()} />
            ) : null}
            {tab === "props" && !selectedComp && !selectedZone ? (
              <div className="rounded-lg border border-dashed border-line-2 p-5 text-center text-sm text-muted">
                <Eye className="mx-auto mb-2 size-5 text-dim" />
                Sélectionnez une zone (corps, manches, capuche…) ou un élément (poche, logo, broderie…) sur le dessin ou dans les calques.
              </div>
            ) : null}

            {tab === "shape" ? (
              <>
                <Field label="Catégorie">
                  <Select value={spec.category} onChange={(e) => update((s) => ({ ...s, category: e.target.value as CategoryId, top: null, bottom: null, headwear: null, bag: null }))}
                    options={CATEGORY_IDS.map((c) => ({ id: c, label: categoryLabel(c) }))} />
                </Field>
                <Field label="Coupe">
                  <Segmented value={spec.fit} options={Object.entries(FIT_LABELS).map(([id, label]) => ({ id, label }))} onChange={(v) => update((s) => ({ ...s, fit: v as DesignSpec["fit"] }))} />
                </Field>
                {PARAM_FIELDS[family].filter((f) => !(family === "headwear" && f.key === "faceOpening" && spec.category !== "balaclava")
                  && !(family === "headwear" && f.key === "brim" && !["cap", "bucket_hat"].includes(spec.category))
                  && !(family === "headwear" && ["cuff", "pompom"].includes(f.key) && spec.category !== "beanie")).map((f) => {
                  const params = spec[family] as Record<string, unknown>;
                  return f.kind === "bool" ? (
                    <Toggle key={f.key} label={f.label} value={Boolean(params[f.key])} onChange={(v) => setParam(f.key, v)} />
                  ) : (
                    <Field key={f.key} label={f.label}>
                      <Select value={String(params[f.key])} onChange={(e) => setParam(f.key, e.target.value)} options={f.options!} />
                    </Field>
                  );
                })}
                <div className="space-y-3 border-t border-line pt-4">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-dim">Réglages fins</p>
                  {(family === "top" || family === "bottom" ? [["length", "Longueur"], ["width", "Ampleur"], ...(family === "top" ? [["sleeveLength", "Longueur de manche"]] : [])] : [["width", "Ampleur"], ["length", "Hauteur"]]).map(([k, l]) => (
                    <Slider key={k} label={l} value={spec.adjust[k as keyof DesignSpec["adjust"]]}
                      onChange={(v) => update((s) => ({ ...s, adjust: { ...s.adjust, [k]: v } }), `adj-${k}`)} />
                  ))}
                </div>
              </>
            ) : null}

            {tab === "finish" ? (
              <>
                <Toggle label="Surpiqûres décoratives visibles" value={spec.stitching.visible} onChange={(v) => update((s) => ({ ...s, stitching: { ...s.stitching, visible: v } }))} />
                <Field label="Type de surpiqûre">
                  <Segmented value={spec.stitching.style} options={[{ id: "single", label: "Simple" }, { id: "double", label: "Double" }, { id: "contrast", label: "Contrastée" }]}
                    onChange={(v) => update((s) => ({ ...s, stitching: { ...s.stitching, style: v as DesignSpec["stitching"]["style"] } }))} />
                </Field>
                <Field label="Couleur du fil">
                  <ColorPicker value={spec.stitching.color} palette={paletteOpts} recent={recent}
                    onChange={(hex) => { update((s) => ({ ...s, stitching: { ...s.stitching, color: hex } }), "stitch-color"); pushRecent(hex); }} />
                </Field>
                <Field label="Notes de conception" hint="reprises dans le dossier technique">
                  <Textarea rows={6} value={spec.notes} onChange={(e) => update((s) => ({ ...s, notes: e.target.value }), "notes")} placeholder="Intentions, points à valider, références fournisseur…" />
                </Field>
              </>
            ) : null}
          </fieldset>
        </aside>
      </div>

      <SaveDialog open={saveOpen} onClose={() => setSaveOpen(false)} projectId={project.id} spec={spec} conceptId={base.conceptId}
        onSaved={(id) => { localStorage.removeItem(draftKey); router.replace(`/projects/${project.id}/editor?version=${id}`); router.refresh(); }} />
      <RenderDialog open={renderOpen} onClose={() => setRenderOpen(false)} projectId={project.id} svgFor={svgFor}
        spec={spec} provider={imageProvider} baseVersionId={base.kind === "version" ? base.id : null} conceptId={base.conceptId} />
    </div>
  );
}

// ============================================================================ panneaux
function ZonePanel({ zone, materials, palette, recent, onChange, onColorDone, onApplyAll }: {
  zone: ZoneStyle; materials: Material[]; palette: { hex: string; name: string }[]; recent: string[];
  onChange: (p: Partial<ZoneStyle>, group?: string) => void; onColorDone: (hex: string) => void; onApplyAll: () => void;
}) {
  const matched = materials.find((m) => m.name === zone.material);
  return (
    <>
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-accent">Zone</p>
        <p className="font-display text-2xl">{ZONE_LABELS[zone.zone]}</p>
      </div>
      <Field label="Couleur">
        <ColorPicker value={zone.color} palette={palette} recent={recent} onChange={(hex) => { onChange({ color: hex }, `zc-${zone.zone}`); onColorDone(hex); }} />
        <button onClick={onApplyAll} className="mt-2 text-xs text-muted underline-offset-2 hover:text-fg hover:underline">Appliquer cette couleur à toutes les zones</button>
      </Field>
      <Field label="Matière" hint="bibliothèque du studio">
        <Select value={matched?.id ?? ""} onChange={(e) => {
          const m = materials.find((x) => x.id === e.target.value);
          if (!m) return;
          const tex = (m.pattern === "quilted" ? "nylon" : m.pattern) as ZoneStyle["texture"];
          onChange({ material: m.name, texture: (TEXTURES as readonly string[]).includes(tex) ? tex : zone.texture });
        }} options={[{ id: "", label: matched ? "" : zone.material ? `${zone.material} (hors bibliothèque)` : "Choisir…" }, ...materials.map((m) => ({ id: m.id, label: `${m.name} — ${m.category}` }))]} />
        <Input className="mt-2" value={zone.material} onChange={(e) => onChange({ material: e.target.value }, `zm-${zone.zone}`)} placeholder="ou saisie libre (à confirmer)" />
        {matched ? (
          <p className="mt-1.5 text-xs text-dim">{matched.composition}{matched.weight_min_gsm ? ` · ${matched.weight_min_gsm}–${matched.weight_max_gsm} g/m² (indicatif)` : " · grammage à définir avec le fournisseur"}</p>
        ) : null}
      </Field>
      <Field label="Texture du rendu">
        <Select value={zone.texture} onChange={(e) => onChange({ texture: e.target.value as ZoneStyle["texture"] })} options={TEXTURES.map((t) => ({ id: t, label: TEXTURE_LABELS[t] }))} />
      </Field>
      <Field label="Finition">
        <Select value={zone.finish} onChange={(e) => onChange({ finish: e.target.value as ZoneStyle["finish"] })} options={FINISHES.map((t) => ({ id: t, label: FINISH_LABELS[t] }))} />
      </Field>
      <Field label="Motif / imprimé">
        <Select value={zone.print} onChange={(e) => onChange({ print: e.target.value as ZoneStyle["print"], secondaryColor: zone.secondaryColor ?? "#d9d4c7" })} options={PRINTS.map((t) => ({ id: t, label: PRINT_LABELS[t] }))} />
      </Field>
      {zone.print !== "none" ? (
        <Field label="Couleur secondaire du motif">
          <ColorPicker value={zone.secondaryColor ?? "#d9d4c7"} palette={palette} recent={recent} onChange={(hex) => { onChange({ secondaryColor: hex }, `zs-${zone.zone}`); onColorDone(hex); }} />
        </Field>
      ) : null}
    </>
  );
}

function ComponentPanel({ comp, family, placements, otherPlacements, palette, recent, logos, projectId, onChange, onColorDone, onDuplicate, onRemove, onLogoUploaded }: {
  comp: DesignComponent; family: string; placements: Placement[]; otherPlacements: Placement[];
  palette: { hex: string; name: string }[]; recent: string[]; logos: { id: string; url: string; caption: string | null }[]; projectId: string;
  onChange: (p: Partial<DesignComponent>, group?: string) => void; onColorDone: (hex: string) => void;
  onDuplicate: () => void; onRemove: () => void; onLogoUploaded: () => void;
}) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  void family;
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-accent">Élément</p>
          <p className="font-display text-2xl">{COMPONENT_LABELS[comp.type]}</p>
        </div>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" icon={<Copy className="size-4" />} onClick={onDuplicate} title="Dupliquer" />
          <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={onRemove} title="Supprimer (Suppr)" />
        </div>
      </div>
      <Field label="Type">
        <Select value={comp.type} onChange={(e) => {
          const type = e.target.value as ComponentType;
          onChange({ type, pocketStyle: type === "pocket" ? comp.pocketStyle ?? "patch" : null, text: TEXT_TYPES.includes(type) ? comp.text ?? "ATELIER" : null, assetId: type === "logo_image" ? comp.assetId ?? logos[0]?.id ?? null : null });
        }} options={COMPONENT_TYPES.filter((t) => t !== "logo_image" || logos.length || comp.type === t).map((t) => ({ id: t, label: COMPONENT_LABELS[t] }))} />
      </Field>
      {comp.type === "pocket" ? (
        <Field label="Style de poche">
          <Select value={comp.pocketStyle ?? "patch"} onChange={(e) => onChange({ pocketStyle: e.target.value as DesignComponent["pocketStyle"] })} options={POCKET_STYLES.map((p) => ({ id: p, label: POCKET_STYLE_LABELS[p] }))} />
        </Field>
      ) : null}
      <Field label="Vue">
        <Segmented value={comp.view} options={[{ id: "front", label: "Face" }, { id: "back", label: "Dos" }]} onChange={(v) => {
          const list = v === comp.view ? placements : otherPlacements;
          if (!list.length) return toast("Aucun emplacement disponible sur cette vue", "danger");
          onChange({ view: v as DesignComponent["view"], placement: list.includes(comp.placement) ? comp.placement : list[0] });
        }} />
      </Field>
      <Field label="Emplacement">
        <Select value={comp.placement} onChange={(e) => onChange({ placement: e.target.value as Placement })}
          options={(placements.includes(comp.placement) ? placements : [comp.placement, ...placements]).map((p) => ({ id: p, label: PLACEMENT_LABELS[p] }))} />
      </Field>
      <Field label="Taille">
        <Segmented value={comp.size} options={[{ id: "small", label: "Petite" }, { id: "medium", label: "Moyenne" }, { id: "large", label: "Grande" }]} onChange={(v) => onChange({ size: v as DesignComponent["size"] })} />
      </Field>
      {TEXT_TYPES.includes(comp.type) ? (
        <Field label="Texte">
          <Input value={comp.text ?? ""} maxLength={60} onChange={(e) => onChange({ text: e.target.value }, `ct-${comp.id}`)} />
        </Field>
      ) : null}
      {comp.type === "logo_image" ? (
        <Field label="Logo importé">
          <div className="grid grid-cols-3 gap-2">
            {logos.map((l) => (
              <button key={l.id} onClick={() => onChange({ assetId: l.id })} className={cx("aspect-square rounded-md bg-paper p-1.5", comp.assetId === l.id ? "ring-2 ring-accent" : "ring-1 ring-line-2")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.url} alt={l.caption ?? "logo"} className="size-full object-contain" />
              </button>
            ))}
          </div>
        </Field>
      ) : null}
      <input ref={fileRef} type="file" hidden accept="image/png,image/svg+xml,image/webp,image/jpeg" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setUploading(true);
        try {
          const r = await uploadAsset(projectId, f, "logo");
          onChange({ type: "logo_image", assetId: r.id, text: null, pocketStyle: null });
          onLogoUploaded();
        } catch (err) {
          toast((err as Error).message, "danger");
        } finally {
          setUploading(false);
        }
      }} />
      {["logo_image", "logo_text", "patch", "print_graphic"].includes(comp.type) ? (
        <Button size="sm" variant="ghost" loading={uploading} onClick={() => fileRef.current?.click()}>Importer un logo (PNG/SVG)…</Button>
      ) : null}
      <Field label="Couleur principale">
        <ColorPicker value={comp.color} palette={palette} recent={recent} onChange={(hex) => { onChange({ color: hex }, `cc-${comp.id}`); onColorDone(hex); }} />
      </Field>
      <Toggle label="Couleur secondaire (contour, rabat, fond)" value={!!comp.secondaryColor} onChange={(v) => onChange({ secondaryColor: v ? "#2b2b2e" : null })} />
      {comp.secondaryColor ? (
        <ColorPicker value={comp.secondaryColor} palette={palette} recent={recent} onChange={(hex) => { onChange({ secondaryColor: hex }, `cs-${comp.id}`); onColorDone(hex); }} />
      ) : null}
    </>
  );
}

// ============================================================================ petits contrôles
function Segmented({ value, options, onChange }: { value: string; options: { id: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="flex rounded-md border border-line-2 p-0.5">
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} className={cx("flex-1 rounded px-2 py-1 text-xs", value === o.id ? "bg-panel-3 text-fg" : "text-muted hover:text-fg")}>{o.label}</button>
      ))}
    </div>
  );
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)} className="flex w-full items-center justify-between gap-3 text-left text-sm text-fg">
      <span>{label}</span>
      <span className={cx("relative h-5 w-9 shrink-0 rounded-full transition-colors", value ? "bg-accent" : "bg-line-2")}>
        <span className={cx("absolute top-0.5 size-4 rounded-full bg-ink transition-all", value ? "left-[18px]" : "left-0.5")} />
      </span>
    </button>
  );
}
function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs text-muted"><span>{label}</span><span className="font-mono text-dim">{value > 0 ? "+" : ""}{Math.round(value * 100)}</span></span>
      <div className="flex items-center gap-2">
        <Minus className="size-3 text-dim" />
        <input type="range" min={-1} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-[#d6b98c]" />
        <Plus className="size-3 text-dim" />
      </div>
    </label>
  );
}

function SourcePicker({ project, base, sources }: { project: string; base: Base; sources: { concepts: { id: string; title: string }[]; versions: { id: string; n: number; label: string | null }[] } }) {
  const router = useRouter();
  const value = base.kind === "blank" ? "" : `${base.kind}:${base.id}`;
  return (
    <select value={value} onChange={(e) => {
      const [k, id] = e.target.value.split(":");
      if (id) router.push(`/projects/${project}/editor?${k}=${id}`);
    }} className="h-8 max-w-[260px] rounded-md border border-line-2 bg-panel-2 px-2 text-xs text-fg focus:outline-none" title="Point de départ de l'édition">
      {base.kind === "blank" ? <option value="">Gabarit vierge</option> : null}
      {sources.versions.length ? (
        <optgroup label="Versions">
          {sources.versions.map((v) => <option key={v.id} value={`version:${v.id}`}>V{v.n}{v.label ? ` — ${v.label}` : ""}</option>)}
        </optgroup>
      ) : null}
      {sources.concepts.length ? (
        <optgroup label="Concepts">
          {sources.concepts.map((c) => <option key={c.id} value={`concept:${c.id}`}>{c.title}</option>)}
        </optgroup>
      ) : null}
    </select>
  );
}

function SaveDialog({ open, onClose, projectId, spec, conceptId, onSaved }: {
  open: boolean; onClose: () => void; projectId: string; spec: DesignSpec; conceptId: string | null; onSaved: (id: string) => void;
}) {
  const toast = useToast();
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const r = await api<{ id: string; version_number: number }>(`/api/projects/${projectId}/versions`, { body: { spec, label: label.trim() || null, conceptId } });
      toast(`Version ${r.version_number} enregistrée`, "ok");
      setLabel("");
      onClose();
      onSaved(r.id);
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Enregistrer une version">
      <p className="text-sm text-muted">Chaque version est un instantané conservé dans l'historique : vous pourrez y revenir, la comparer ou en faire le dossier technique.</p>
      <Field label="Nom de la version (facultatif)" className="mt-4">
        <Input autoFocus value={label} maxLength={120} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="ex. Coloris kaki, poches revues" />
      </Field>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Annuler</Button>
        <Button variant="primary" loading={busy} onClick={save} icon={<Save className="size-4" />}>Enregistrer</Button>
      </div>
    </Modal>
  );
}

const RENDER_STYLES = [
  { id: "packshot", label: "Packshot studio (fond neutre)" },
  { id: "ghost", label: "Mannequin invisible" },
  { id: "worn", label: "Porté (silhouette sans visage identifiable)" },
  { id: "lifestyle", label: "Mise en situation" },
];

function RenderDialog({ open, onClose, projectId, svgFor, spec, provider, baseVersionId, conceptId }: {
  open: boolean; onClose: () => void; projectId: string; svgFor: (v: View, forExport?: boolean) => string; spec: DesignSpec;
  provider: { provider: string; configured: boolean; model: string }; baseVersionId: string | null; conceptId: string | null;
}) {
  const toast = useToast();
  const router = useRouter();
  const [view, setView] = useState<View>("front");
  const [style, setStyle] = useState("packshot");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setResult(null);
    try {
      const png = await svgToPngDataUrl(svgFor(view, true), 900);
      const r = await api<{ url: string }>(`/api/projects/${projectId}/renders`, {
        body: { reference: png, view, style, notes: notes.trim() || null, spec, versionId: baseVersionId, conceptId },
      });
      setResult(r.url);
      router.refresh();
      toast("Rendu ajouté à la galerie", "ok");
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={() => !busy && onClose()} title="Rendu photo-réaliste (IA)" wide>
      {!provider.configured ? (
        <div className="rounded-lg border border-warn/30 bg-warn/5 p-4 text-sm text-warn">
          Aucun fournisseur d'images n'est configuré. Ajoutez une clé {provider.provider === "openai" ? "OPENAI_API_KEY" : "GEMINI_API_KEY"} côté serveur (voir README) pour activer cette fonction.
          Le dessin à plat, l'éditeur et les exports fonctionnent sans.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Le dessin à plat sert de référence de structure ; le modèle d'image ({provider.model}) produit une visualisation de présentation.
              Le résultat peut s'écarter du dessin (détails, proportions) : la spec et les dessins à plat restent la référence.
            </p>
            <Field label="Vue de référence">
              <Segmented value={view} options={[{ id: "front", label: "Face" }, { id: "back", label: "Dos" }]} onChange={(v) => setView(v as View)} />
            </Field>
            <Field label="Mise en scène">
              <Select value={style} onChange={(e) => setStyle(e.target.value)} options={RENDER_STYLES} />
            </Field>
            <Field label="Précisions (facultatif)">
              <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Lumière douce, fond béton, vue de trois-quarts…" />
            </Field>
            {busy ? <Working label="Génération de l'image…" hint="15 à 60 s" /> : (
              <Button variant="primary" className="w-full" icon={<Camera className="size-4" />} onClick={go}>Générer le rendu</Button>
            )}
            <p className="text-xs text-dim">Chaque rendu est facturé par le fournisseur d'images et compte dans le quota quotidien.</p>
          </div>
          <div className="board flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg">
            {result ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={result} alt="Rendu IA" className="size-full object-contain" />
            ) : (
              <div className="nv-flat w-3/4 opacity-70" dangerouslySetInnerHTML={{ __html: svgFor(view, true) }} />
            )}
          </div>
        </div>
      )}
      <p className="sr-only">{spec.category}</p>
    </Modal>
  );
}

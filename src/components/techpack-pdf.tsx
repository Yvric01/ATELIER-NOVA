"use client";
/**
 * Dossier technique PDF (généré dans le navigateur avec @react-pdf/renderer).
 * Chargé dynamiquement uniquement au moment de l'export.
 */
import { createContext, useContext } from "react";
import { Document, Font, Image, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import type { TechPack } from "@/lib/ai/schemas";
import type { DesignSpec } from "@/lib/design/spec";
import { COMPONENT_LABELS, PLACEMENT_LABELS, POCKET_STYLE_LABELS } from "@/lib/design/spec";
import { describeSpec, describeZones } from "@/lib/design/describe";

// Helvetica standard (WinAnsi) : on remplace les caractères hors jeu.
const clean = (s: unknown) =>
  String(s ?? "")
    .replace(/[   ]/g, " ")
    .replace(/[−–]/g, "-")
    .replace(/→/g, "->")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/≈/g, "~")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\u0000-ÿŒœ—…€•]/g, "");

// Pas de césure automatique (règles anglaises, inadaptées au français et
// source connue d'erreurs de mise en page) : les mots passent à la ligne entiers.
Font.registerHyphenationCallback((word) => [word]);

/**
 * Mode « sûr » : mise en page simplifiée (sans éléments répétés sur chaque page,
 * sans blocs insécables, sans espacement de lettres) utilisée en repli si le
 * moteur PDF échoue sur la mise en page complète.
 */
const SafeMode = createContext(false);

const INK = "#141414", MUTED = "#6b675e", LINE = "#d9d5cc", GOLD = "#a8875a";
const s = StyleSheet.create({
  page: { paddingTop: 54, paddingBottom: 48, paddingHorizontal: 40, fontSize: 9, color: INK, fontFamily: "Helvetica", lineHeight: 1.35 },
  header: { position: "absolute", top: 20, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: MUTED, borderBottomWidth: 0.5, borderBottomColor: LINE, paddingBottom: 6 },
  footer: { position: "absolute", bottom: 20, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: MUTED },
  h1: { fontSize: 26, fontFamily: "Times-Roman", marginBottom: 4 },
  h2: { fontSize: 13, fontFamily: "Times-Roman", marginTop: 14, marginBottom: 6, color: INK },
  eyebrow: { fontSize: 7, letterSpacing: 1.6, color: GOLD, textTransform: "uppercase" },
  muted: { color: MUTED },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: LINE },
  th: { fontSize: 7, color: MUTED, textTransform: "uppercase", paddingVertical: 4, paddingHorizontal: 3 },
  td: { paddingVertical: 3.5, paddingHorizontal: 3 },
  badge: { fontSize: 6.5, paddingVertical: 1.5, paddingHorizontal: 4, borderRadius: 6, textTransform: "uppercase" },
  box: { borderWidth: 0.5, borderColor: LINE, borderRadius: 4, padding: 8 },
  warn: { backgroundColor: "#fbf3e4", borderColor: "#e5c98e", borderWidth: 0.5, borderRadius: 4, padding: 8, marginTop: 10 },
});
const ST: Record<string, { label: string; bg: string; fg: string }> = {
  confirmed: { label: "Confirmé", bg: "#e3f1e6", fg: "#2b6b3d" },
  estimated: { label: "Estimé IA", bg: "#f4ecdf", fg: "#8a6a3b" },
  to_confirm: { label: "À confirmer", bg: "#fbe9d9", fg: "#a1521c" },
};
function Badge({ v }: { v: string }) {
  const m = ST[v] ?? ST.estimated;
  return <Text style={[s.badge, { backgroundColor: m.bg, color: m.fg }]}>{clean(m.label)}</Text>;
}
function Table({ cols: rawCols, rows }: { cols: { label: string; w: number; key: string; badge?: boolean }[]; rows: Record<string, unknown>[] }) {
  const safe = useContext(SafeMode);
  // Largeurs normalisées : leur somme ne dépasse jamais 100 %.
  const total = rawCols.reduce((a, c) => a + c.w, 0);
  const k = total > 100 ? 100 / total : 1;
  const cols = rawCols.map((c) => ({ ...c, w: Math.floor(c.w * k * 10) / 10 }));
  return (
    <View>
      <View style={[s.row, { borderBottomColor: INK }]} fixed={!safe}>
        {cols.map((c) => <Text key={c.key} style={[s.th, { width: `${c.w}%` }]}>{clean(c.label)}</Text>)}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={s.row} wrap={safe}>
          {cols.map((c) => (
            <View key={c.key} style={[s.td, { width: `${c.w}%` }]}>
              {c.badge ? <Badge v={String(r[c.key] ?? "estimated")} /> : <Text>{clean(r[c.key])}</Text>}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
function List({ items, ordered }: { items: string[]; ordered?: boolean }) {
  const safe = useContext(SafeMode);
  return (
    <View>
      {items.map((it, i) => (
        <View key={i} style={{ flexDirection: "row", marginBottom: 2 }} wrap={safe}>
          <Text style={{ width: 16, color: MUTED }}>{ordered ? `${i + 1}.` : "•"}</Text>
          <Text style={{ flex: 1 }}>{clean(it)}</Text>
        </View>
      ))}
    </View>
  );
}

function Header({ name, styleNumber, date }: { name: string; styleNumber: string; date: string }) {
  if (useContext(SafeMode)) return null;
  return (
    <View style={s.header} fixed>
      <Text>{clean(`ATELIER NOVA — Dossier technique — ${name}`)}</Text>
      <Text>{clean(`${styleNumber} · ${date}`)}</Text>
    </View>
  );
}
function Footer() {
  if (useContext(SafeMode)) return null;
  return (
    <View style={s.footer} fixed>
      <Text>{clean("Document de travail — ne remplace ni un patron industriel ni un prototype physique.")}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

export interface PdfInput {
  project: { name: string; category: string; season: string; status: string };
  conceptTitle: string | null;
  versionLabel: string | null;
  tp: TechPack;
  spec: DesignSpec;
  front: string;
  back: string;
}

function TechpackDoc({ project, conceptTitle, versionLabel, tp, spec, front, back, safe }: PdfInput & { safe: boolean }) {
  const date = new Date().toLocaleDateString("fr-FR", { dateStyle: "long" });
  const zones = describeZones(spec);
  return (
    <SafeMode.Provider value={safe}>
    <Document title={clean(`Dossier technique — ${project.name}`)} author="Atelier Nova" creator="Atelier Nova">
      <Page size="A4" style={s.page}>
        <Header name={project.name} styleNumber={tp.styleNumber} date={date} />
        <Text style={safe ? [s.eyebrow, { letterSpacing: 0 }] : s.eyebrow}>Dossier technique · {clean(tp.styleNumber)}</Text>
        <Text style={s.h1}>{clean(project.name)}</Text>
        <Text style={s.muted}>{clean(`${project.category} · ${project.season} · ${project.status}${conceptTitle ? ` · Concept « ${conceptTitle} »` : ""}${versionLabel ? ` · ${versionLabel}` : ""}`)}</Text>
        <View style={{ flexDirection: "row", marginTop: 14 }}>
          {[["Face", front], ["Dos", back]].map(([l, src], i) => (
            <View key={l} style={[s.box, { flex: 1, alignItems: "center", marginLeft: i ? 12 : 0 }]}>
              {/* Hauteur explicite : évite un calcul de proportions instable. */}
              {/* eslint-disable-next-line jsx-a11y/alt-text */}
              <Image src={src} style={{ width: "100%", height: 300, objectFit: "contain" }} />
              <Text style={[s.muted, { fontSize: 7, marginTop: 2, letterSpacing: safe ? 0 : 1.4 }]}>{l.toUpperCase()} — DESSIN À PLAT</Text>
            </View>
          ))}
        </View>
        <Text style={s.h2}>Présentation</Text>
        <Text>{clean(tp.productOverview)}</Text>
        <View style={s.warn}>
          <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 2 }}>Légende des statuts</Text>
          <Text>{clean("CONFIRMÉ : choisi explicitement par le créateur. ESTIMÉ IA : recommandation à valider. À CONFIRMER : donnée à établir avec le fabricant ou le fournisseur (grammages exacts, références, tolérances, gradation).")}</Text>
        </View>

        <Text style={s.h2} break>Caractéristiques & construction</Text>
        <List items={describeSpec(spec)} />
        <Text style={s.h2}>Zones (spécification visuelle)</Text>
        <Table cols={[{ label: "Zone", key: "zone", w: 20 }, { label: "Couleur", key: "color", w: 12 }, { label: "Matière", key: "material", w: 30 }, { label: "Texture", key: "texture", w: 14 }, { label: "Finition", key: "finish", w: 12 }, { label: "Motif", key: "print", w: 12 }]}
          rows={zones.map((z) => ({ ...z, print: z.print ?? "-" }))} />
        {spec.components.length ? (
          <>
            <Text style={s.h2}>Éléments & placements</Text>
            <Table cols={[{ label: "Élément", key: "t", w: 28 }, { label: "Emplacement", key: "p", w: 26 }, { label: "Vue", key: "v", w: 10 }, { label: "Taille", key: "s", w: 10 }, { label: "Couleur", key: "c", w: 12 }, { label: "Texte", key: "x", w: 14 }]}
              rows={spec.components.map((c) => ({ t: COMPONENT_LABELS[c.type] + (c.pocketStyle ? ` ${POCKET_STYLE_LABELS[c.pocketStyle].toLowerCase()}` : ""), p: PLACEMENT_LABELS[c.placement], v: c.view === "front" ? "Face" : "Dos", s: { small: "S", medium: "M", large: "L" }[c.size], c: c.color, x: c.text ?? "" }))} />
          </>
        ) : null}
        <Text style={s.h2}>Pièces</Text>
        <Table cols={[{ label: "Pièce", key: "part", w: 18 }, { label: "Description", key: "description", w: 38 }, { label: "Matière", key: "material", w: 18 }, { label: "Couleur", key: "color", w: 12 }, { label: "Statut", key: "status", w: 14, badge: true }]} rows={tp.parts} />

        <Text style={s.h2} break>Matières</Text>
        <Table cols={[{ label: "Matière", key: "name", w: 18 }, { label: "Composition", key: "composition", w: 18 }, { label: "Grammage", key: "weight", w: 16 }, { label: "Usage", key: "usage", w: 20 }, { label: "Réf. fournisseur", key: "supplierRef", w: 14 }, { label: "Statut", key: "status", w: 14, badge: true }]} rows={tp.materials} />
        <Text style={s.h2}>Couleurs</Text>
        <View>
          {tp.colors.map((c, i) => (
            <View key={i} style={[s.row, { alignItems: "center", paddingVertical: 3 }]} wrap={false}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : "#cccccc", marginRight: 8, borderWidth: 0.5, borderColor: LINE }} />
              <Text style={{ width: "22%" }}>{clean(c.name)}</Text>
              <Text style={{ width: "12%", color: MUTED }}>{clean(c.hex)}</Text>
              <Text style={{ width: "26%" }}>{clean(c.pantoneHint)}</Text>
              <Text style={{ flex: 1, color: MUTED }}>{clean(c.usage)}</Text>
            </View>
          ))}
        </View>
        <Text style={s.h2}>Coutures</Text>
        <Table cols={[{ label: "Emplacement", key: "location", w: 24 }, { label: "Type", key: "type", w: 24 }, { label: "Spécification", key: "spec", w: 38 }, { label: "Statut", key: "status", w: 14, badge: true }]} rows={tp.seams} />
        <Text style={s.h2}>Fermetures & fournitures</Text>
        <Table cols={[{ label: "Article", key: "item", w: 18 }, { label: "Description", key: "description", w: 34 }, { label: "Qté", key: "quantity", w: 10 }, { label: "Placement", key: "placement", w: 24 }, { label: "Statut", key: "status", w: 14, badge: true }]} rows={tp.trims} />

        <Text style={s.h2} break>Tableau de mesures ({clean(tp.measurements.unit)}) — taille de base {clean(tp.measurements.baseSize)}</Text>
        <Table
          cols={[{ label: "Code", key: "code", w: 7 }, { label: "Point de mesure", key: "name", w: 24 }, ...tp.measurements.sizes.map((sz, i) => ({ label: sz, key: `v${i}`, w: Math.max(6, Math.floor(46 / Math.max(1, tp.measurements.sizes.length))) })), { label: "Tol.", key: "tolerance", w: 9 }]}
          rows={tp.measurements.points.map((p) => ({ ...p, ...Object.fromEntries(p.values.map((v, i) => [`v${i}`, v])) }))} />
        <Text style={[s.muted, { marginTop: 4 }]}>{clean(tp.measurements.note)}</Text>
        <Text style={s.h2}>Méthode de mesure</Text>
        <List items={tp.measurements.points.map((p) => `${p.code} — ${p.name} : ${p.howToMeasure}`)} />

        <Text style={s.h2} break>Instructions de fabrication</Text>
        <List items={tp.constructionSteps} ordered />
        <Text style={s.h2}>Nomenclature (BOM)</Text>
        <Table cols={[{ label: "Composant", key: "component", w: 22 }, { label: "Description", key: "description", w: 38 }, { label: "Qté", key: "quantity", w: 10 }, { label: "Unité", key: "unit", w: 16 }, { label: "Statut", key: "status", w: 14, badge: true }]} rows={tp.bom} />
        <Text style={s.h2}>Étiquetage & conditionnement</Text>
        <List items={tp.labeling} />
        <Text style={s.h2}>Contrôles qualité</Text>
        <List items={tp.qualityChecks} />
        <View style={s.warn} wrap={safe || tp.toConfirmWithManufacturer.length > 12}>
          <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 3 }}>Points à confirmer avec le fabricant</Text>
          <List items={tp.toConfirmWithManufacturer} />
        </View>
        {spec.notes ? (<><Text style={s.h2}>Notes du créateur</Text><Text>{clean(spec.notes)}</Text></>) : null}
        <Text style={s.h2}>Avertissements</Text>
        <List items={[...tp.disclaimers, "Les dessins à plat sont des représentations de style générées à partir de la spécification : ils ne constituent pas un patron industriel."]} />
        <Footer />
      </Page>
    </Document>
    </SafeMode.Provider>
  );
}

/** Rendu brut dans un mode donné (exposé pour les tests). */
export function renderTechpackPdf(input: PdfInput, safe: boolean): Promise<Blob> {
  return pdf(<TechpackDoc {...input} safe={safe} />).toBlob();
}

export async function buildTechpackPdf(input: PdfInput): Promise<Blob> {
  try {
    return await renderTechpackPdf(input, false);
  } catch (e) {
    console.warn("PDF : mise en page complète impossible, repli en mode simplifié", e);
    try {
      return await renderTechpackPdf(input, true);
    } catch (e2) {
      throw new Error(`Export PDF impossible (${(e2 as Error).message}). Le dossier reste consultable à l'écran.`);
    }
  }
}

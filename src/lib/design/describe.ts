/**
 * Libellés et description textuelle d'une DesignSpec (éditeur, comparaison,
 * dossier technique). Partagé client/serveur.
 */
import type { DesignSpec, Family } from "./spec";
import { COMPONENT_LABELS, PLACEMENT_LABELS, POCKET_STYLE_LABELS, TEXTURE_LABELS, ZONE_LABELS, FINISH_LABELS, PRINT_LABELS } from "./spec";
import { familyOf } from "./defaults";

export const FIT_LABELS: Record<string, string> = { slim: "Ajustée", regular: "Standard", relaxed: "Décontractée", oversized: "Oversize" };

type Opt = { id: string; label: string };
export interface ParamField {
  key: string;
  label: string;
  kind: "enum" | "bool";
  options?: Opt[];
}

const o = (pairs: [string, string][]): Opt[] => pairs.map(([id, label]) => ({ id, label }));

/** Paramètres de forme éditables, par famille de produit. */
export const PARAM_FIELDS: Record<Family, ParamField[]> = {
  top: [
    { key: "length", label: "Longueur", kind: "enum", options: o([["cropped", "Courte"], ["regular", "Standard"], ["long", "Longue"]]) },
    { key: "sleeve", label: "Manches", kind: "enum", options: o([["none", "Sans manches"], ["short", "Courtes"], ["three_quarter", "Trois-quarts"], ["long", "Longues"]]) },
    { key: "sleeveConstruction", label: "Montage des manches", kind: "enum", options: o([["set_in", "Montées"], ["raglan", "Raglan"], ["drop_shoulder", "Épaules tombantes"]]) },
    { key: "sleeveVolume", label: "Volume des manches", kind: "enum", options: o([["slim", "Près du bras"], ["regular", "Standard"], ["wide", "Larges"], ["puffed", "Bouffantes"]]) },
    { key: "neckline", label: "Encolure / col", kind: "enum", options: o([["crew", "Ras du cou"], ["v_neck", "Col V"], ["polo_collar", "Col polo"], ["shirt_collar", "Col chemise"], ["mock_neck", "Col montant court"], ["funnel", "Col cheminée"], ["stand_collar", "Col officier"], ["hood", "Capuche (encolure)"]]) },
    { key: "hood", label: "Capuche", kind: "enum", options: o([["none", "Aucune"], ["attached", "Fixe"], ["detachable", "Amovible"]]) },
    { key: "closure", label: "Fermeture", kind: "enum", options: o([["none", "Aucune"], ["full_zip", "Zip intégral"], ["half_zip", "Demi-zip"], ["asymmetric_zip", "Zip asymétrique"], ["buttons", "Boutons"], ["snaps", "Pressions"]]) },
    { key: "hem", label: "Bas", kind: "enum", options: o([["plain", "Ourlet simple"], ["ribbed", "Bord-côte"], ["elastic", "Élastique"], ["drawcord", "Cordon de serrage"]]) },
    { key: "cuffs", label: "Poignets", kind: "enum", options: o([["plain", "Simples"], ["ribbed", "Bord-côte"], ["elastic", "Élastiques"], ["adjustable_tab", "Pattes réglables"]]) },
    { key: "quilting", label: "Matelassage", kind: "enum", options: o([["none", "Aucun"], ["horizontal", "Horizontal"], ["box", "Caissons"], ["diamond", "Losanges"]]) },
    { key: "yoke", label: "Empiècement d'épaules", kind: "bool" },
    { key: "sidePanels", label: "Panneaux latéraux", kind: "bool" },
  ],
  bottom: [
    { key: "length", label: "Longueur", kind: "enum", options: o([["short", "Short"], ["knee", "Au genou"], ["cropped", "Cheville"], ["full", "Longue"]]) },
    { key: "legShape", label: "Forme de jambe", kind: "enum", options: o([["skinny", "Slim"], ["straight", "Droite"], ["tapered", "Fuselée"], ["wide", "Large"], ["baggy", "Baggy"]]) },
    { key: "waistband", label: "Ceinture", kind: "enum", options: o([["elastic_drawcord", "Élastique + cordon"], ["belt_loops", "Passants + braguette"], ["elastic", "Élastique"]]) },
    { key: "hem", label: "Bas de jambe", kind: "enum", options: o([["plain", "Ourlet simple"], ["ribbed_cuff", "Bord-côte"], ["elastic", "Élastique"], ["toggle", "Cordon + stop"]]) },
    { key: "kneePanels", label: "Empiècements genoux", kind: "bool" },
    { key: "sideStripe", label: "Bande latérale", kind: "bool" },
  ],
  headwear: [
    { key: "height", label: "Hauteur", kind: "enum", options: o([["short", "Courte"], ["regular", "Standard"], ["slouchy", "Slouchy"]]) },
    { key: "cuff", label: "Revers", kind: "bool" },
    { key: "pompom", label: "Pompon", kind: "bool" },
    { key: "faceOpening", label: "Ouverture visage (cagoule)", kind: "enum", options: o([["full_face", "Visage complet"], ["eyes", "Yeux"], ["open_neck", "Cou ouvert"]]) },
    { key: "brim", label: "Visière / bord", kind: "enum", options: o([["curved", "Incurvée"], ["flat", "Plate"], ["wide", "Large"], ["none", "Aucune"]]) },
  ],
  bag: [
    { key: "size", label: "Taille", kind: "enum", options: o([["small", "Petit"], ["medium", "Moyen"], ["large", "Grand"]]) },
    { key: "closure", label: "Fermeture", kind: "enum", options: o([["open", "Ouvert"], ["zip", "Zip"], ["flap", "Rabat"], ["drawstring", "Coulisse"]]) },
    { key: "frontPocket", label: "Poche avant", kind: "bool" },
    { key: "sidePockets", label: "Poches latérales", kind: "bool" },
  ],
};

export function paramsOf(spec: DesignSpec): Record<string, unknown> | null {
  const f = familyOf(spec.category);
  return (spec[f] as Record<string, unknown> | null) ?? null;
}

export function paramLabel(family: Family, key: string, value: unknown): string {
  const f = PARAM_FIELDS[family].find((x) => x.key === key);
  if (!f) return String(value);
  if (f.kind === "bool") return value ? "oui" : "non";
  return f.options?.find((x) => x.id === value)?.label ?? String(value);
}

/** Liste lisible des caractéristiques de forme. */
export function describeSpec(spec: DesignSpec): string[] {
  const family = familyOf(spec.category);
  const params = paramsOf(spec);
  const out = [`Coupe : ${FIT_LABELS[spec.fit] ?? spec.fit}`];
  if (!params) return out;
  for (const f of PARAM_FIELDS[family]) {
    const v = params[f.key];
    if (f.kind === "bool") {
      if (v) out.push(f.label);
    } else if (v !== undefined && !(family === "headwear" && f.key === "faceOpening" && spec.category !== "balaclava")
      && !(family === "headwear" && f.key === "brim" && !["cap", "bucket_hat"].includes(spec.category))) {
      out.push(`${f.label} : ${paramLabel(family, f.key, v).toLowerCase()}`);
    }
  }
  return out;
}

export function describeZones(spec: DesignSpec) {
  return spec.zones.map((z) => ({
    zone: ZONE_LABELS[z.zone],
    color: z.color,
    secondaryColor: z.secondaryColor,
    material: z.material,
    texture: TEXTURE_LABELS[z.texture],
    finish: FINISH_LABELS[z.finish],
    print: z.print !== "none" ? PRINT_LABELS[z.print] : null,
  }));
}

export function describeComponent(c: DesignSpec["components"][number]) {
  const base = COMPONENT_LABELS[c.type] + (c.type === "pocket" && c.pocketStyle ? ` ${POCKET_STYLE_LABELS[c.pocketStyle].toLowerCase()}` : "");
  return `${base} — ${PLACEMENT_LABELS[c.placement].toLowerCase()} (${c.view === "front" ? "face" : "dos"})${c.text ? ` « ${c.text} »` : ""}`;
}

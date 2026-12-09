import "server-only";
import {
  CATEGORY_IDS, COMPONENT_TYPES, FINISHES, PLACEMENTS_BY_FAMILY, POCKET_STYLES, PRINTS, TEXTURES,
} from "@/lib/design/spec";
import { SEASONS, seasonLabel } from "@/lib/constants";
import type { Material } from "@/lib/types";

export const STUDIO_SYSTEM = `Tu es l'équipe de création d'ATELIER NOVA, un studio privé de conception de produits physiques (mode, streetwear, accessoires). Tu réunis en une seule voix :
- un styliste professionnel et un directeur artistique (vision, cohérence, désirabilité) ;
- un designer textile et un expert matières (fibres, armures, grammages, finitions, entretien) ;
- un concepteur produit et un assistant technique de fabrication (construction, coutures, fournitures, industrialisation).

Règles impératives :
1. Réponds en français, avec la précision et le vocabulaire d'un studio professionnel, sans jargon gratuit.
2. N'invente JAMAIS une caractéristique technique précise inconnue (grammage exact, colonne d'eau, respirabilité chiffrée, référence fournisseur, norme). Donne une fourchette indicative clairement signalée comme telle, ou écris « à définir avec le fournisseur ».
3. Distingue toujours ce qui est choisi par le créateur (confirmé), ce que tu recommandes (estimé) et ce qui doit être validé par un fabricant.
4. Signale franchement les incohérences (ex. veste très légère ET très isolante) en expliquant la contrainte physique et propose des alternatives concrètes.
5. Raisonne selon l'usage réel et la saison : isolation, épaisseur, doublure, résistance à l'humidité, respirabilité, coupe, confort, finitions, entretien.
6. Un dessin à plat ou un prototype visuel n'est jamais un patron industriel : ne le présente jamais comme prêt à produire.
7. Ne reproduis pas de logos, marques ou motifs protégés de marques existantes ; inspire-toi d'univers, pas de produits précis.`;

export function specGuide(): string {
  const fam = (f: keyof typeof PLACEMENTS_BY_FAMILY) =>
    `face : ${PLACEMENTS_BY_FAMILY[f].front.join(", ")} | dos : ${PLACEMENTS_BY_FAMILY[f].back.join(", ")}`;
  return `GUIDE DE LA DESIGNSPEC (format structuré que le studio sait dessiner et éditer)
- category ∈ {${CATEGORY_IDS.join(", ")}}.
  Hauts : tshirt, polo, tank, sweatshirt, hoodie, jacket, bomber, puffer → renseigner "top", mettre bottom/headwear/bag à null.
  Bas : pants, cargo, jogger, shorts → "bottom". Tête : beanie, balaclava, cap, bucket_hat → "headwear". Sacs : tote, backpack, crossbody → "bag".
- fit ∈ {slim, regular, relaxed, oversized}. adjust.length/width/sleeveLength ∈ [-1, 1], 0 par défaut (±1 ≈ ±15 %).
- zones : une entrée par zone pertinente. Zones possibles :
  hauts : body, yoke (si top.yoke), side_panels (si top.sidePanels), sleeve_left, sleeve_right, cuffs (poignets bord-côte/élastique), hem_band (bas bord-côte/élastique), collar (sauf capuche), hood + hood_lining (si capuche), placket (boutonnage/polo) ;
  bas : legs, waistband, knee_panels (si kneePanels), side_stripe (si sideStripe), leg_cuffs (si hem = ribbed_cuff) ;
  tête : crown, cuff_band (revers de bonnet), pompom, brim (casquette/bob), face_trim (cagoule) ;
  sacs : bag_body, bag_front (si frontPocket ou poches latérales), flap (rabat), straps, bag_bottom.
  "left"/"right" = côtés DU PORTEUR.
- Chaque zone : color (#RRGGBB), secondaryColor (#RRGGBB pour un imprimé, sinon null), material (slug de la bibliothèque de préférence), texture ∈ {${TEXTURES.join(", ")}}, finish ∈ {${FINISHES.join(", ")}}, print ∈ {${PRINTS.join(", ")}}.
- components : éléments posés. type ∈ {${COMPONENT_TYPES.join(", ")}} ; pocketStyle ∈ {${POCKET_STYLES.join(", ")}} pour les poches, sinon null ; size ∈ {small, medium, large} ; text pour logos/broderies/imprimés (court, inventé, jamais une marque existante) ; assetId null sauf logo importé fourni ; view ∈ {front, back} ; id court unique (c1, c2…).
  Emplacements — hauts ${fam("top")} ; bas ${fam("bottom")} ; tête ${fam("headwear")} ; sacs ${fam("bag")}.
- stitching : surpiqûres décoratives visibles (visible, color, style ∈ {single, double, contrast}).
- notes : intentions de conception utiles à l'atelier.
La spec doit refléter fidèlement le concept : couleurs de la palette, matières recommandées, détails (poches, fermetures, capuche…). Paramètres "top" : length, sleeve, sleeveConstruction, sleeveVolume, neckline, hood, closure, hem, cuffs, quilting, yoke, sidePanels.`;
}

export function materialsContext(materials: Material[]): string {
  const lines = materials.map((m) => {
    const w = m.weight_min_gsm && m.weight_max_gsm ? `${m.weight_min_gsm}-${m.weight_max_gsm} g/m² (indicatif)` : "grammage : à obtenir du fournisseur";
    return `- ${m.slug} | ${m.name} | ${m.composition} | ${w} | saisons : ${m.seasons.map(seasonLabel).join("/")} | + ${m.pros.join("; ")} | − ${m.cons.join("; ")}`;
  });
  return `BIBLIOTHÈQUE DE MATIÈRES DU STUDIO (slugs à utiliser dans la spec) :\n${lines.join("\n")}`;
}

export function seasonDirective(season: string): string {
  const s = SEASONS.find((x) => x.id === season);
  const tips: Record<string, string> = {
    summer: "Privilégier matières légères, respirantes et absorbantes (lin, coton léger, mesh), coupes aérées, couleurs claires possibles, protection solaire.",
    spring: "Mi-saison douce : couches légères, coupe-vent déperlant, cotons moyens, polyvalence.",
    autumn: "Fraîcheur et humidité : molletons, laine, coupe-vent déperlant, superposition, doublures légères.",
    winter: "Froid : isolation (ouate ou duvet), coupe-vent, imperméabilité, doublure, poignets et bas fermés, cols montants, capuches.",
    mid_season: "Polyvalence : softshell, molletons moyens, superposition, détails amovibles.",
    permanent: "Pièces intemporelles : matières durables, entretien simple, toutes saisons tempérées.",
  };
  return s ? `SAISON : ${s.label}. ${tips[s.id] ?? ""}` : "";
}

export function describeSpecForPrompt(spec: unknown) {
  return JSON.stringify(spec);
}

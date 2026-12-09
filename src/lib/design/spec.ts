/**
 * DesignSpec — description STRUCTURÉE d'un produit.
 *
 * C'est la source de vérité du studio :
 *  - l'IA la produit (sortie structurée validée par ce schéma),
 *  - le moteur de rendu la dessine (dessins à plat face/dos, par zones),
 *  - l'éditeur la modifie zone par zone sans régénérer l'image,
 *  - le dossier technique la décrit pour l'atelier,
 *  - un futur module 3D pourra la convertir en géométrie/patrons.
 *
 * Contraintes : schéma compatible « structured outputs » (pas de bornes
 * numériques ni de longueurs dans le JSON Schema) → les bornes sont
 * appliquées ensuite par `normalizeSpec`.
 */
import { z } from "zod";

export const CATEGORY_IDS = [
  "tshirt", "polo", "tank", "sweatshirt", "hoodie", "jacket", "bomber", "puffer",
  "pants", "cargo", "jogger", "shorts",
  "beanie", "balaclava", "cap", "bucket_hat",
  "tote", "backpack", "crossbody",
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const FAMILY_OF: Record<CategoryId, "top" | "bottom" | "headwear" | "bag"> = {
  tshirt: "top", polo: "top", tank: "top", sweatshirt: "top", hoodie: "top", jacket: "top", bomber: "top", puffer: "top",
  pants: "bottom", cargo: "bottom", jogger: "bottom", shorts: "bottom",
  beanie: "headwear", balaclava: "headwear", cap: "headwear", bucket_hat: "headwear",
  tote: "bag", backpack: "bag", crossbody: "bag",
};

export const ZONE_IDS = [
  // Hauts
  "body", "yoke", "side_panels", "sleeve_left", "sleeve_right", "cuffs", "hem_band", "collar", "hood", "hood_lining", "placket",
  // Bas
  "legs", "waistband", "knee_panels", "side_stripe", "leg_cuffs",
  // Tête
  "crown", "cuff_band", "pompom", "brim", "face_trim",
  // Sacs
  "bag_body", "bag_front", "flap", "straps", "bag_bottom",
] as const;
export type ZoneId = (typeof ZONE_IDS)[number];

export const ZONE_LABELS: Record<ZoneId, string> = {
  body: "Corps", yoke: "Empiècement épaules", side_panels: "Panneaux latéraux",
  sleeve_left: "Manche gauche", sleeve_right: "Manche droite", cuffs: "Poignets", hem_band: "Bas / ceinture",
  collar: "Col", hood: "Capuche", hood_lining: "Doublure de capuche", placket: "Patte de boutonnage",
  legs: "Jambes", waistband: "Ceinture", knee_panels: "Empiècements genoux", side_stripe: "Bande latérale", leg_cuffs: "Bas de jambe",
  crown: "Calotte / corps", cuff_band: "Revers", pompom: "Pompon", brim: "Visière / bord", face_trim: "Contour visage",
  bag_body: "Corps du sac", bag_front: "Poche avant", flap: "Rabat", straps: "Anses / bretelles", bag_bottom: "Fond",
};

export const TEXTURES = [
  "solid", "jersey", "fleece", "rib", "ripstop", "twill", "denim", "knit", "wool", "linen",
  "pique", "leather", "cordura", "nylon", "reflective", "corduroy", "mesh",
] as const;
export const TEXTURE_LABELS: Record<(typeof TEXTURES)[number], string> = {
  solid: "Uni", jersey: "Jersey", fleece: "Molleton / polaire", rib: "Côtes", ripstop: "Ripstop", twill: "Sergé",
  denim: "Denim", knit: "Tricot", wool: "Drap de laine", linen: "Lin", pique: "Piqué", leather: "Cuir / simili",
  cordura: "Nylon haute ténacité", nylon: "Nylon lisse", reflective: "Réfléchissant", corduroy: "Velours côtelé", mesh: "Filet / mesh",
};

export const FINISHES = ["matte", "brushed", "washed", "satin", "gloss", "coated", "metallic", "reflective"] as const;
export const FINISH_LABELS: Record<(typeof FINISHES)[number], string> = {
  matte: "Mat", brushed: "Brossé", washed: "Délavé", satin: "Satiné", gloss: "Brillant", coated: "Enduit",
  metallic: "Métallisé", reflective: "Réfléchissant",
};

export const PRINTS = ["none", "stripes", "check", "camo", "dots", "gradient", "tiger_stripe"] as const;
export const PRINT_LABELS: Record<(typeof PRINTS)[number], string> = {
  none: "Aucun", stripes: "Rayures", check: "Carreaux", camo: "Camouflage", dots: "Pois", gradient: "Dégradé",
  tiger_stripe: "Rayures organiques",
};

export const COMPONENT_TYPES = [
  "pocket", "logo_text", "logo_image", "embroidery", "print_graphic", "patch", "reflective_tape",
  "label", "drawcord", "velcro_tab", "eyelets", "zip_pull", "buckle", "toggle",
] as const;
export type ComponentType = (typeof COMPONENT_TYPES)[number];
export const COMPONENT_LABELS: Record<ComponentType, string> = {
  pocket: "Poche", logo_text: "Logo texte", logo_image: "Logo (image importée)", embroidery: "Broderie",
  print_graphic: "Imprimé / graphique", patch: "Écusson", reflective_tape: "Bande réfléchissante",
  label: "Étiquette tissée", drawcord: "Cordon de serrage", velcro_tab: "Patte auto-agrippante",
  eyelets: "Œillets", zip_pull: "Tirette de zip", buckle: "Boucle", toggle: "Stop-cordon",
};

export const POCKET_STYLES = ["patch", "flap", "welt", "zip", "kangaroo", "slant", "cargo", "mesh"] as const;
export const POCKET_STYLE_LABELS: Record<(typeof POCKET_STYLES)[number], string> = {
  patch: "Plaquée", flap: "À rabat", welt: "Passepoilée", zip: "Zippée", kangaroo: "Kangourou",
  slant: "En biais", cargo: "Cargo à soufflet", mesh: "Filet",
};

export const PLACEMENTS = [
  "chest_left", "chest_right", "chest_center", "center_front", "kangaroo", "waist_left", "waist_right",
  "hem_left", "hem_right", "sleeve_left", "sleeve_right", "upper_arm_left", "upper_arm_right",
  "back_center", "back_upper", "back_lower", "hood", "collar",
  "thigh_left", "thigh_right", "knee_left", "knee_right", "hip_left", "hip_right",
  "back_pocket_left", "back_pocket_right", "ankle_left", "ankle_right",
  "front_center", "side", "cuff_front", "top", "flap", "strap",
] as const;
export type Placement = (typeof PLACEMENTS)[number];
export const PLACEMENT_LABELS: Record<Placement, string> = {
  chest_left: "Poitrine gauche", chest_right: "Poitrine droite", chest_center: "Poitrine centre",
  center_front: "Plein devant", kangaroo: "Ventre", waist_left: "Taille gauche", waist_right: "Taille droite",
  hem_left: "Bas gauche", hem_right: "Bas droit", sleeve_left: "Manche gauche", sleeve_right: "Manche droite",
  upper_arm_left: "Haut de manche gauche", upper_arm_right: "Haut de manche droite",
  back_center: "Dos centre", back_upper: "Haut du dos", back_lower: "Bas du dos", hood: "Capuche", collar: "Col",
  thigh_left: "Cuisse gauche", thigh_right: "Cuisse droite", knee_left: "Genou gauche", knee_right: "Genou droit",
  hip_left: "Hanche gauche", hip_right: "Hanche droite", back_pocket_left: "Poche arrière gauche",
  back_pocket_right: "Poche arrière droite", ankle_left: "Cheville gauche", ankle_right: "Cheville droite",
  front_center: "Devant centre", side: "Côté", cuff_front: "Revers devant", top: "Sommet", flap: "Rabat", strap: "Bandoulière",
};

/** Placements pertinents par famille et par vue (utilisé par l'éditeur et l'IA). */
export const PLACEMENTS_BY_FAMILY: Record<"top" | "bottom" | "headwear" | "bag", { front: Placement[]; back: Placement[] }> = {
  top: {
    front: ["chest_left", "chest_right", "chest_center", "center_front", "kangaroo", "waist_left", "waist_right", "hem_left", "hem_right", "sleeve_left", "sleeve_right", "upper_arm_left", "upper_arm_right", "collar"],
    back: ["back_center", "back_upper", "back_lower", "hood", "sleeve_left", "sleeve_right"],
  },
  bottom: {
    front: ["hip_left", "hip_right", "thigh_left", "thigh_right", "knee_left", "knee_right", "ankle_left", "ankle_right"],
    back: ["back_pocket_left", "back_pocket_right", "back_upper", "thigh_left", "thigh_right"],
  },
  headwear: { front: ["front_center", "cuff_front", "side", "top"], back: ["back_center"] },
  bag: { front: ["front_center", "flap", "side", "strap", "top"], back: ["back_center", "strap"] },
};

const hex = z.string().describe("Couleur hexadécimale #RRGGBB");

export const ZoneStyleSchema = z.object({
  zone: z.enum(ZONE_IDS),
  color: hex,
  secondaryColor: hex.nullable().describe("Seconde couleur pour l'imprimé, sinon null"),
  material: z.string().describe("Slug de la bibliothèque de matières (ex. cotton-fleece) ou nom libre"),
  texture: z.enum(TEXTURES),
  finish: z.enum(FINISHES),
  print: z.enum(PRINTS),
});
export type ZoneStyle = z.infer<typeof ZoneStyleSchema>;

export const ComponentSchema = z.object({
  id: z.string().describe("Identifiant court unique, ex. c1"),
  type: z.enum(COMPONENT_TYPES),
  placement: z.enum(PLACEMENTS),
  view: z.enum(["front", "back"]),
  color: hex,
  secondaryColor: hex.nullable(),
  size: z.enum(["small", "medium", "large"]),
  pocketStyle: z.enum(POCKET_STYLES).nullable().describe("Seulement pour type=pocket"),
  text: z.string().nullable().describe("Texte du logo / de la broderie / de l'imprimé, sinon null"),
  assetId: z.string().nullable().describe("Identifiant d'image importée (logo_image), sinon null"),
});
export type DesignComponent = z.infer<typeof ComponentSchema>;

export const TopParamsSchema = z.object({
  length: z.enum(["cropped", "regular", "long"]),
  sleeve: z.enum(["none", "short", "three_quarter", "long"]),
  sleeveConstruction: z.enum(["set_in", "raglan", "drop_shoulder"]),
  sleeveVolume: z.enum(["slim", "regular", "wide", "puffed"]),
  neckline: z.enum(["crew", "v_neck", "polo_collar", "shirt_collar", "mock_neck", "funnel", "stand_collar", "hood"]),
  hood: z.enum(["none", "attached", "detachable"]),
  closure: z.enum(["none", "full_zip", "half_zip", "asymmetric_zip", "buttons", "snaps"]),
  hem: z.enum(["plain", "ribbed", "elastic", "drawcord"]),
  cuffs: z.enum(["plain", "ribbed", "elastic", "adjustable_tab"]),
  quilting: z.enum(["none", "horizontal", "diamond", "box"]),
  yoke: z.boolean(),
  sidePanels: z.boolean(),
});

export const BottomParamsSchema = z.object({
  length: z.enum(["short", "knee", "cropped", "full"]),
  legShape: z.enum(["skinny", "straight", "tapered", "wide", "baggy"]),
  waistband: z.enum(["elastic_drawcord", "belt_loops", "elastic"]),
  hem: z.enum(["plain", "ribbed_cuff", "elastic", "toggle"]),
  kneePanels: z.boolean(),
  sideStripe: z.boolean(),
});

export const HeadwearParamsSchema = z.object({
  height: z.enum(["short", "regular", "slouchy"]),
  cuff: z.boolean().describe("Revers (bonnet)"),
  pompom: z.boolean(),
  faceOpening: z.enum(["full_face", "eyes", "open_neck"]).describe("Cagoule uniquement ; sinon full_face"),
  brim: z.enum(["curved", "flat", "wide", "none"]),
});

export const BagParamsSchema = z.object({
  size: z.enum(["small", "medium", "large"]),
  closure: z.enum(["open", "zip", "flap", "drawstring"]),
  frontPocket: z.boolean(),
  sidePockets: z.boolean(),
});

export const DesignSpecSchema = z.object({
  schemaVersion: z.literal(1),
  category: z.enum(CATEGORY_IDS),
  fit: z.enum(["slim", "regular", "relaxed", "oversized"]),
  adjust: z
    .object({
      length: z.number().describe("Ajustement fin de la longueur, de -1 à 1 (0 = standard)"),
      width: z.number().describe("Ajustement fin de l'ampleur, de -1 à 1"),
      sleeveLength: z.number().describe("Ajustement fin de la longueur de manche, de -1 à 1"),
    })
    .describe("Réglages fins ; mettre 0 par défaut"),
  top: TopParamsSchema.nullable().describe("Obligatoire pour les hauts, sinon null"),
  bottom: BottomParamsSchema.nullable().describe("Obligatoire pour les bas, sinon null"),
  headwear: HeadwearParamsSchema.nullable().describe("Obligatoire pour les accessoires de tête, sinon null"),
  bag: BagParamsSchema.nullable().describe("Obligatoire pour les sacs, sinon null"),
  zones: z.array(ZoneStyleSchema).describe("Une entrée par zone pertinente pour la catégorie"),
  components: z.array(ComponentSchema),
  stitching: z.object({
    visible: z.boolean(),
    color: hex,
    style: z.enum(["single", "double", "contrast"]),
  }),
  notes: z.string().describe("Notes de conception libres (peut être vide)"),
});
export type DesignSpec = z.infer<typeof DesignSpecSchema>;
export type TopParams = z.infer<typeof TopParamsSchema>;
export type BottomParams = z.infer<typeof BottomParamsSchema>;
export type HeadwearParams = z.infer<typeof HeadwearParamsSchema>;
export type BagParams = z.infer<typeof BagParamsSchema>;
export type Family = "top" | "bottom" | "headwear" | "bag";

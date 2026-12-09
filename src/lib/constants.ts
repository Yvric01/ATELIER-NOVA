/** Référentiels métier partagés client/serveur (libellés en français). */

export const PROJECT_STATUSES = [
  { id: "idea", label: "Idée" },
  { id: "design", label: "Conception" },
  { id: "prototype", label: "Prototype" },
  { id: "validation", label: "Validation" },
  { id: "manufacturing_ready", label: "Prêt pour étude de fabrication" },
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]["id"];

export const SEASONS = [
  { id: "spring", label: "Printemps" },
  { id: "summer", label: "Été" },
  { id: "autumn", label: "Automne" },
  { id: "winter", label: "Hiver" },
  { id: "mid_season", label: "Mi-saison" },
  { id: "permanent", label: "Collection permanente" },
] as const;
export type Season = (typeof SEASONS)[number]["id"];

/** Familles de produits : déterminent le gabarit de rendu et les zones éditables. */
export const PRODUCT_CATEGORIES = [
  { id: "tshirt", label: "T-shirt", family: "top", group: "Hauts" },
  { id: "polo", label: "Polo", family: "top", group: "Hauts" },
  { id: "tank", label: "Débardeur", family: "top", group: "Hauts" },
  { id: "sweatshirt", label: "Sweat", family: "top", group: "Sweats & hoodies" },
  { id: "hoodie", label: "Hoodie", family: "top", group: "Sweats & hoodies" },
  { id: "jacket", label: "Veste", family: "top", group: "Vestes & blousons" },
  { id: "bomber", label: "Blouson / bomber", family: "top", group: "Vestes & blousons" },
  { id: "puffer", label: "Doudoune", family: "top", group: "Vestes & blousons" },
  { id: "pants", label: "Pantalon", family: "bottom", group: "Bas" },
  { id: "cargo", label: "Pantalon cargo", family: "bottom", group: "Bas" },
  { id: "jogger", label: "Jogging", family: "bottom", group: "Bas" },
  { id: "shorts", label: "Short", family: "bottom", group: "Bas" },
  { id: "beanie", label: "Bonnet", family: "headwear", group: "Accessoires de tête" },
  { id: "balaclava", label: "Cagoule", family: "headwear", group: "Accessoires de tête" },
  { id: "cap", label: "Casquette", family: "headwear", group: "Accessoires de tête" },
  { id: "bucket_hat", label: "Bob", family: "headwear", group: "Accessoires de tête" },
  { id: "tote", label: "Sac cabas", family: "bag", group: "Sacs & maroquinerie" },
  { id: "backpack", label: "Sac à dos", family: "bag", group: "Sacs & maroquinerie" },
  { id: "crossbody", label: "Sac bandoulière", family: "bag", group: "Sacs & maroquinerie" },
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]["id"];
export type ProductFamily = (typeof PRODUCT_CATEGORIES)[number]["family"];

/** Catégories de projet : catégories produit + ensembles et collections. */
export const PROJECT_CATEGORIES = [
  ...PRODUCT_CATEGORIES.map((c) => ({ id: c.id as string, label: c.label, group: c.group as string })),
  { id: "outfit", label: "Ensemble complet", group: "Ensembles" },
  { id: "accessory", label: "Accessoire divers", group: "Accessoires" },
  { id: "other", label: "Autre", group: "Autre" },
];

export function categoryLabel(id: string) {
  return PROJECT_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
export function seasonLabel(id: string) {
  return SEASONS.find((s) => s.id === id)?.label ?? id;
}
export function statusLabel(id: string) {
  return PROJECT_STATUSES.find((s) => s.id === id)?.label ?? id;
}
export function familyOf(category: string): ProductFamily | null {
  return PRODUCT_CATEGORIES.find((c) => c.id === category)?.family ?? null;
}

/** Directions de variantes proposées dans le studio. */
export const VARIANT_DIRECTIONS = [
  { id: "minimalist", label: "Plus minimaliste" },
  { id: "futuristic", label: "Plus futuriste" },
  { id: "wider", label: "Coupe plus large" },
  { id: "fitted", label: "Coupe plus ajustée" },
  { id: "luxury", label: "Plus luxueuse" },
  { id: "sporty", label: "Plus sportive" },
  { id: "technical", label: "Plus technique" },
] as const;

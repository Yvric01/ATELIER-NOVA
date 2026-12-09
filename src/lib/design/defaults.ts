import {
  CATEGORY_IDS,
  COMPONENT_TYPES,
  FINISHES,
  PLACEMENTS,
  POCKET_STYLES,
  PRINTS,
  TEXTURES,
  DesignSpecSchema,
  FAMILY_OF,
  ZONE_IDS,
  type BagParams,
  type BottomParams,
  type CategoryId,
  type DesignComponent,
  type DesignSpec,
  type Family,
  type HeadwearParams,
  type TopParams,
  type ZoneId,
  type ZoneStyle,
} from "./spec";

const HEX = /^#[0-9a-fA-F]{6}$/;
export function safeHex(v: unknown, fallback: string): string {
  if (typeof v === "string") {
    if (HEX.test(v)) return v.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(v)) return ("#" + [...v.slice(1)].map((c) => c + c).join("")).toLowerCase();
  }
  return fallback;
}
const clamp = (n: unknown, lo: number, hi: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : 0;

export function familyOf(category: CategoryId): Family {
  return FAMILY_OF[category];
}

export function defaultTop(category: CategoryId): TopParams {
  const base: TopParams = {
    length: "regular", sleeve: "short", sleeveConstruction: "set_in", sleeveVolume: "regular", neckline: "crew",
    hood: "none", closure: "none", hem: "plain", cuffs: "plain", quilting: "none", yoke: false, sidePanels: false,
  };
  switch (category) {
    case "polo": return { ...base, neckline: "polo_collar", closure: "buttons" };
    case "tank": return { ...base, sleeve: "none" };
    case "sweatshirt": return { ...base, sleeve: "long", hem: "ribbed", cuffs: "ribbed", sleeveConstruction: "raglan" };
    case "hoodie": return { ...base, sleeve: "long", hem: "ribbed", cuffs: "ribbed", neckline: "hood", hood: "attached", sleeveConstruction: "drop_shoulder" };
    case "jacket": return { ...base, sleeve: "long", neckline: "stand_collar", closure: "full_zip", hem: "drawcord", cuffs: "adjustable_tab" };
    case "bomber": return { ...base, sleeve: "long", neckline: "stand_collar", closure: "full_zip", hem: "ribbed", cuffs: "ribbed", length: "cropped" };
    case "puffer": return { ...base, sleeve: "long", neckline: "funnel", closure: "full_zip", hem: "elastic", cuffs: "elastic", quilting: "horizontal" };
    default: return base;
  }
}

export function defaultBottom(category: CategoryId): BottomParams {
  switch (category) {
    case "cargo": return { length: "full", legShape: "straight", waistband: "belt_loops", hem: "toggle", kneePanels: false, sideStripe: false };
    case "jogger": return { length: "full", legShape: "tapered", waistband: "elastic_drawcord", hem: "ribbed_cuff", kneePanels: false, sideStripe: false };
    case "shorts": return { length: "knee", legShape: "wide", waistband: "elastic_drawcord", hem: "plain", kneePanels: false, sideStripe: false };
    default: return { length: "full", legShape: "straight", waistband: "belt_loops", hem: "plain", kneePanels: false, sideStripe: false };
  }
}

export function defaultHeadwear(category: CategoryId): HeadwearParams {
  switch (category) {
    case "balaclava": return { height: "regular", cuff: false, pompom: false, faceOpening: "full_face", brim: "none" };
    case "cap": return { height: "regular", cuff: false, pompom: false, faceOpening: "full_face", brim: "curved" };
    case "bucket_hat": return { height: "regular", cuff: false, pompom: false, faceOpening: "full_face", brim: "wide" };
    default: return { height: "regular", cuff: true, pompom: false, faceOpening: "full_face", brim: "none" };
  }
}

export function defaultBag(category: CategoryId): BagParams {
  switch (category) {
    case "backpack": return { size: "medium", closure: "zip", frontPocket: true, sidePockets: true };
    case "crossbody": return { size: "small", closure: "flap", frontPocket: false, sidePockets: false };
    default: return { size: "large", closure: "open", frontPocket: false, sidePockets: false };
  }
}

/** Zones réellement présentes compte tenu des paramètres. */
export function activeZones(spec: Pick<DesignSpec, "category" | "top" | "bottom" | "headwear" | "bag">): ZoneId[] {
  const fam = familyOf(spec.category);
  if (fam === "top") {
    const t = spec.top ?? defaultTop(spec.category);
    const z: ZoneId[] = ["body"];
    if (t.yoke) z.push("yoke");
    if (t.sidePanels) z.push("side_panels");
    if (t.sleeve !== "none") z.push("sleeve_left", "sleeve_right");
    if (t.sleeve !== "none" && t.cuffs !== "plain" && t.cuffs !== "adjustable_tab") z.push("cuffs");
    if (t.hem === "ribbed" || t.hem === "elastic") z.push("hem_band");
    if (t.neckline !== "hood" && t.hood === "none") z.push("collar");
    if (t.neckline === "hood" || t.hood !== "none") z.push("hood", "hood_lining");
    if (t.closure === "buttons" || t.closure === "snaps" || t.neckline === "polo_collar") z.push("placket");
    return z;
  }
  if (fam === "bottom") {
    const b = spec.bottom ?? defaultBottom(spec.category);
    const z: ZoneId[] = ["legs", "waistband"];
    if (b.kneePanels) z.push("knee_panels");
    if (b.sideStripe) z.push("side_stripe");
    if (b.hem === "ribbed_cuff") z.push("leg_cuffs");
    return z;
  }
  if (fam === "headwear") {
    const h = spec.headwear ?? defaultHeadwear(spec.category);
    const z: ZoneId[] = ["crown"];
    if (spec.category === "beanie" && h.cuff) z.push("cuff_band");
    if (h.pompom && spec.category === "beanie") z.push("pompom");
    if (spec.category === "cap" || spec.category === "bucket_hat") z.push("brim");
    if (spec.category === "balaclava" && h.faceOpening !== "open_neck") z.push("face_trim");
    return z;
  }
  const b = spec.bag ?? defaultBag(spec.category);
  const z: ZoneId[] = ["bag_body", "straps", "bag_bottom"];
  if (b.frontPocket) z.push("bag_front");
  if (b.closure === "flap" || spec.category === "crossbody") z.push("flap");
  return z;
}

const DEFAULT_MATERIAL: Partial<Record<ZoneId, { material: string; texture: ZoneStyle["texture"] }>> = {
  cuffs: { material: "rib-knit", texture: "rib" },
  hem_band: { material: "rib-knit", texture: "rib" },
  leg_cuffs: { material: "rib-knit", texture: "rib" },
  cuff_band: { material: "merino-knit", texture: "rib" },
  waistband: { material: "rib-knit", texture: "rib" },
  straps: { material: "cordura-nylon", texture: "cordura" },
};

function baseMaterialFor(category: CategoryId): { material: string; texture: ZoneStyle["texture"] } {
  switch (category) {
    case "tshirt": case "tank": return { material: "cotton-jersey", texture: "jersey" };
    case "polo": return { material: "cotton-pique", texture: "pique" };
    case "sweatshirt": case "hoodie": case "jogger": return { material: "cotton-fleece", texture: "fleece" };
    case "jacket": return { material: "nylon-ripstop", texture: "ripstop" };
    case "bomber": return { material: "nylon-ripstop", texture: "nylon" };
    case "puffer": return { material: "nylon-ripstop", texture: "nylon" };
    case "pants": case "cargo": case "shorts": return { material: "cotton-twill-canvas", texture: "twill" };
    case "beanie": case "balaclava": return { material: "merino-knit", texture: "knit" };
    case "cap": case "bucket_hat": return { material: "cotton-twill-canvas", texture: "twill" };
    default: return { material: "cordura-nylon", texture: "cordura" };
  }
}

export function defaultZoneStyle(category: CategoryId, zone: ZoneId, baseColor = "#2b2b2e"): ZoneStyle {
  const m = DEFAULT_MATERIAL[zone] ?? baseMaterialFor(category);
  const waistKnit = zone === "waistband" && !["jogger", "shorts"].includes(category);
  return {
    zone,
    color: zone === "hood_lining" ? "#3a3a3e" : zone === "pompom" ? "#d9d4c7" : baseColor,
    secondaryColor: null,
    material: waistKnit ? baseMaterialFor(category).material : m.material,
    texture: waistKnit ? baseMaterialFor(category).texture : m.texture,
    finish: "matte",
    print: "none",
  };
}

export function defaultSpec(category: CategoryId, baseColor = "#2b2b2e"): DesignSpec {
  const fam = familyOf(category);
  const spec: DesignSpec = {
    schemaVersion: 1,
    category,
    fit: category === "hoodie" ? "relaxed" : "regular",
    adjust: { length: 0, width: 0, sleeveLength: 0 },
    top: fam === "top" ? defaultTop(category) : null,
    bottom: fam === "bottom" ? defaultBottom(category) : null,
    headwear: fam === "headwear" ? defaultHeadwear(category) : null,
    bag: fam === "bag" ? defaultBag(category) : null,
    zones: [],
    components: [],
    stitching: { visible: false, color: "#d9d4c7", style: "single" },
    notes: "",
  };
  spec.zones = activeZones(spec).map((z) => defaultZoneStyle(category, z, baseColor));
  if (category === "cargo") {
    spec.components.push(
      makeComponent("p1", "pocket", "thigh_right", "front", baseColor, "cargo"),
      makeComponent("p2", "pocket", "thigh_left", "front", baseColor, "cargo"),
    );
  }
  if (category === "hoodie") spec.components.push(makeComponent("p1", "pocket", "kangaroo", "front", baseColor, "kangaroo"));
  return spec;
}

export function makeComponent(
  id: string,
  type: DesignComponent["type"],
  placement: DesignComponent["placement"],
  view: "front" | "back",
  color: string,
  pocketStyle: DesignComponent["pocketStyle"] = null,
): DesignComponent {
  return { id, type, placement, view, color, secondaryColor: null, size: "medium", pocketStyle, text: null, assetId: null };
}

let counter = 0;
export function newComponentId(existing: DesignComponent[]): string {
  const ids = new Set(existing.map((c) => c.id));
  let id: string;
  do {
    counter += 1;
    id = `c${Date.now().toString(36).slice(-4)}${counter}`;
  } while (ids.has(id));
  return id;
}

/**
 * Rend une spec sûre et cohérente, quelle que soit sa provenance (IA, base,
 * éditeur) : catégorie valide, paramètres de la bonne famille, couleurs
 * hexadécimales, bornes des réglages, zones présentes et uniques.
 */
export function normalizeSpec(input: unknown): DesignSpec {
  const raw = (typeof input === "object" && input ? input : {}) as Partial<DesignSpec>;
  const category: CategoryId = CATEGORY_IDS.includes(raw.category as CategoryId) ? (raw.category as CategoryId) : "tshirt";
  const fallback = defaultSpec(category);
  const parsed = DesignSpecSchema.safeParse({ ...fallback, ...raw, category, schemaVersion: 1 });
  const spec: DesignSpec = parsed.success ? parsed.data : mergeLoose(fallback, raw);
  const fam = familyOf(category);

  spec.top = fam === "top" ? { ...defaultTop(category), ...(spec.top ?? {}) } : null;
  spec.bottom = fam === "bottom" ? { ...defaultBottom(category), ...(spec.bottom ?? {}) } : null;
  spec.headwear = fam === "headwear" ? { ...defaultHeadwear(category), ...(spec.headwear ?? {}) } : null;
  spec.bag = fam === "bag" ? { ...defaultBag(category), ...(spec.bag ?? {}) } : null;
  if (spec.top) {
    if (spec.top.neckline === "hood" && spec.top.hood === "none") spec.top.hood = "attached";
    if (category === "tank") spec.top.sleeve = "none";
  }
  spec.adjust = {
    length: clamp(spec.adjust?.length, -1, 1),
    width: clamp(spec.adjust?.width, -1, 1),
    sleeveLength: clamp(spec.adjust?.sleeveLength, -1, 1),
  };

  const byZone = new Map<ZoneId, ZoneStyle>();
  const base = safeHex(spec.zones?.find((z) => z.zone === "body" || z.zone === "legs" || z.zone === "crown" || z.zone === "bag_body")?.color, "#2b2b2e");
  for (const z of spec.zones ?? []) {
    if (!ZONE_IDS.includes(z.zone) || byZone.has(z.zone)) continue;
    byZone.set(z.zone, {
      ...defaultZoneStyle(category, z.zone, base),
      ...z,
      color: safeHex(z.color, base),
      secondaryColor: z.secondaryColor ? safeHex(z.secondaryColor, "#d9d4c7") : null,
      material: String(z.material ?? "").slice(0, 80),
      texture: TEXTURES.includes(z.texture) ? z.texture : "solid",
      finish: FINISHES.includes(z.finish) ? z.finish : "matte",
      print: PRINTS.includes(z.print) ? z.print : "none",
    });
  }
  spec.zones = activeZones(spec).map((zone) => byZone.get(zone) ?? defaultZoneStyle(category, zone, base));

  const seen = new Set<string>();
  spec.components = (spec.components ?? [])
    .filter((c) => COMPONENT_TYPES.includes(c.type) && PLACEMENTS.includes(c.placement))
    .slice(0, 40)
    .map((c, i) => {
    let id = String(c.id ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || `c${i + 1}`;
    while (seen.has(id)) id = `${id}x`;
    seen.add(id);
    return {
      ...c,
      id,
      color: safeHex(c.color, "#d9d4c7"),
      secondaryColor: c.secondaryColor ? safeHex(c.secondaryColor, "#2b2b2e") : null,
      text: c.text ? String(c.text).slice(0, 60) : null,
      assetId: c.assetId ? String(c.assetId).replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64) : null,
      view: c.view === "back" ? "back" : "front",
      size: ["small", "medium", "large"].includes(c.size) ? c.size : "medium",
      pocketStyle: c.type === "pocket" ? (c.pocketStyle && POCKET_STYLES.includes(c.pocketStyle) ? c.pocketStyle : "patch") : null,
    };
    });
  spec.stitching = {
    visible: Boolean(spec.stitching?.visible),
    color: safeHex(spec.stitching?.color, "#d9d4c7"),
    style: spec.stitching?.style ?? "single",
  };
  spec.notes = typeof spec.notes === "string" ? spec.notes.slice(0, 4000) : "";
  return spec;
}

/** Repli tolérant quand une spec ancienne/incomplète ne valide pas le schéma strict. */
function mergeLoose(fallback: DesignSpec, raw: Partial<DesignSpec>): DesignSpec {
  const pick = <T,>(v: unknown, ok: (x: unknown) => boolean, d: T): T => (ok(v) ? (v as T) : d);
  const isObj = (x: unknown) => typeof x === "object" && x !== null;
  return {
    ...fallback,
    fit: pick(raw.fit, (x) => ["slim", "regular", "relaxed", "oversized"].includes(x as string), fallback.fit),
    adjust: pick(raw.adjust, isObj, fallback.adjust),
    top: pick(raw.top, isObj, fallback.top),
    bottom: pick(raw.bottom, isObj, fallback.bottom),
    headwear: pick(raw.headwear, isObj, fallback.headwear),
    bag: pick(raw.bag, isObj, fallback.bag),
    zones: Array.isArray(raw.zones) ? (raw.zones as ZoneStyle[]) : fallback.zones,
    components: Array.isArray(raw.components) ? (raw.components as DesignComponent[]).filter(isObj) : [],
    stitching: pick(raw.stitching, isObj, fallback.stitching),
    notes: typeof raw.notes === "string" ? raw.notes : "",
  };
}

export function zoneStyle(spec: DesignSpec, zone: ZoneId): ZoneStyle | undefined {
  return spec.zones.find((z) => z.zone === zone);
}

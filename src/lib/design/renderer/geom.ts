import type { Placement, ZoneId } from "../spec";

export interface Pt {
  x: number;
  y: number;
}
export const P = (x: number, y: number): Pt => ({ x, y });
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const mirror = (p: Pt, cx = 200): Pt => ({ x: 2 * cx - p.x, y: p.y });
export const len = (a: Pt) => Math.hypot(a.x, a.y);
export const norm = (a: Pt): Pt => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l };
};

const f = (n: number) => (Math.round(n * 10) / 10).toString();
export const pt = (p: Pt) => `${f(p.x)} ${f(p.y)}`;

/** Petit constructeur de chemins SVG. */
export class Path {
  private parts: string[] = [];
  M(p: Pt) { this.parts.push(`M${pt(p)}`); return this; }
  L(...ps: Pt[]) { for (const p of ps) this.parts.push(`L${pt(p)}`); return this; }
  Q(c: Pt, p: Pt) { this.parts.push(`Q${pt(c)} ${pt(p)}`); return this; }
  C(c1: Pt, c2: Pt, p: Pt) { this.parts.push(`C${pt(c1)} ${pt(c2)} ${pt(p)}`); return this; }
  Z() { this.parts.push("Z"); return this; }
  toString() { return this.parts.join(" "); }
}

export const poly = (...ps: Pt[]) => {
  const p = new Path().M(ps[0]);
  p.L(...ps.slice(1));
  return p.Z().toString();
};
export const rect = (x: number, y: number, w: number, h: number) =>
  poly(P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h));
export function roundRect(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  return `M${f(x + r)} ${f(y)} H${f(x + w - r)} Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + r)} V${f(y + h - r)} Q${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} H${f(x + r)} Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - r)} V${f(y + r)} Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)} Z`;
}
export const line = (a: Pt, b: Pt) => `M${pt(a)} L${pt(b)}`;

export interface ZoneShape {
  zone: ZoneId;
  d: string;
  /** Chemin de découpe : la zone = d ∩ clip (empiècements, bandes…). */
  clip?: string;
}

export interface Anchor {
  x: number;
  y: number;
  /** Largeur/hauteur disponibles pour l'élément. */
  w: number;
  h: number;
  rot?: number;
}

export interface Geometry {
  shapes: ZoneShape[];
  /** Détails non interactifs dessinés au-dessus des zones (coutures, fermetures…). */
  details: string[];
  anchors: Partial<Record<Placement, Anchor>>;
  /** Silhouette complète (ombre portée). */
  silhouette: string[];
  /** Détails découpés à la forme d'une zone (matelassage, côtes…). */
  clippedDetails?: { zone: ZoneId; content: string }[];
}

/** Trait de dessin technique lisible sur fond clair comme sur tissu sombre. */
export function strokeLine(d: string, opts: { dash?: string; width?: number } = {}) {
  const w = opts.width ?? 1.1;
  const dash = opts.dash ? ` stroke-dasharray="${opts.dash}"` : "";
  return `<path d="${d}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="${w + 1.4}" stroke-linecap="round" stroke-linejoin="round"${dash}/><path d="${d}" fill="none" stroke="rgba(12,12,14,0.78)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
}

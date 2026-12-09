/**
 * Moteur de rendu des dessins à plat (« flats ») à partir d'une DesignSpec.
 *
 * Fonction pure → chaîne SVG. Utilisée par :
 *  - l'éditeur (sélection par zone via les attributs data-zone / data-component),
 *  - les cartes de concepts et la galerie,
 *  - l'export PNG (référence envoyée au générateur d'images) et le PDF.
 *
 * Chaque zone est un élément distinct : modifier une zone ne touche jamais
 * les autres (pas de régénération globale d'image).
 */
import type { DesignComponent, DesignSpec, ZoneId, ZoneStyle } from "../spec";
import { FAMILY_OF } from "../spec";
import { type Anchor, type Geometry, roundRect, strokeLine } from "./geom";
import { topGeometry, button, snap, zipper } from "./top";
import { bottomGeometry } from "./bottom";
import { bagGeometry, headwearGeometry } from "./accessories";

export type View = "front" | "back";
export const VIEWBOX = { x: -20, y: 0, w: 440, h: 520 };

export interface RenderOptions {
  /** Préfixe unique : plusieurs SVG coexistent dans la même page (ids globaux). */
  idPrefix?: string;
  selected?: { kind: "zone" | "component"; id: string } | null;
  /** Images de logos importés : assetId → URL (data: URL pour les exports). */
  assets?: Record<string, string>;
  background?: string | null;
  width?: number;
  height?: number;
  /** Ombre portée sous la silhouette. */
  shadow?: boolean;
  interactive?: boolean;
}

export function geometryFor(spec: DesignSpec, view: View): Geometry {
  switch (FAMILY_OF[spec.category]) {
    case "top": return topGeometry(spec, view);
    case "bottom": return bottomGeometry(spec, view);
    case "headwear": return headwearGeometry(spec, view);
    default: return bagGeometry(spec, view);
  }
}

export function escapeXml(s: string) {
  return s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// ----------------------------------------------------------------------------- couleurs
function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export function luminance(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}
export function mix(hex: string, other: string, t: number) {
  const a = hexToRgb(hex), b = hexToRgb(other);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${c(a.r, b.r)}${c(a.g, b.g)}${c(a.b, b.b)}`;
}

// ----------------------------------------------------------------------------- motifs de texture
function texturePattern(id: string, texture: ZoneStyle["texture"]): string | null {
  const D = "rgba(0,0,0,", W = "rgba(255,255,255,";
  const pat = (w: number, h: number, body: string, extra = "") =>
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"${extra}>${body}</pattern>`;
  switch (texture) {
    case "jersey": return pat(4, 4, `<path d="M1 0v3" stroke="${D}0.09)" stroke-width=".8"/><path d="M3 1v3" stroke="${W}0.05)" stroke-width=".8"/>`);
    case "fleece": return pat(7, 7, `<circle cx="1" cy="2" r=".7" fill="${D}0.12)"/><circle cx="4.5" cy="5" r=".6" fill="${W}0.07)"/><circle cx="5.5" cy="1" r=".5" fill="${D}0.08)"/>`);
    case "rib": return pat(6, 10, `<rect x="0" width="2.4" height="10" fill="${D}0.16)"/><rect x="3" width="1" height="10" fill="${W}0.06)"/>`);
    case "ripstop": return pat(14, 14, `<path d="M0 .5H14M.5 0V14" stroke="${W}0.14)" stroke-width="1"/><path d="M0 7.5H14M7.5 0V14" stroke="${D}0.06)" stroke-width=".6"/>`);
    case "twill": return pat(6, 6, `<path d="M-1 7L7 -1M2 8L8 2" stroke="${D}0.12)" stroke-width="1"/>`);
    case "denim": return pat(6, 6, `<path d="M-1 7L7 -1" stroke="${W}0.13)" stroke-width="1.1"/><circle cx="4" cy="4" r=".5" fill="${W}0.12)"/>`);
    case "knit": return pat(10, 8, `<path d="M0 1L5 6L10 1" fill="none" stroke="${D}0.16)" stroke-width="1"/><path d="M0 4L5 9L10 4" fill="none" stroke="${W}0.05)" stroke-width=".8"/>`);
    case "wool": return pat(9, 9, `<circle cx="2" cy="3" r=".9" fill="${D}0.1)"/><circle cx="6" cy="7" r=".8" fill="${W}0.06)"/><circle cx="7" cy="1.5" r=".6" fill="${D}0.08)"/><circle cx="3.5" cy="7.5" r=".5" fill="${W}0.05)"/>`);
    case "linen": return pat(12, 12, `<path d="M0 3H12M0 9.5H12" stroke="${D}0.07)" stroke-width=".9"/><path d="M4 0V12M10 0V12" stroke="${W}0.06)" stroke-width=".7"/>`);
    case "pique": return pat(5, 5, `<circle cx="2.5" cy="2.5" r="1" fill="${D}0.15)"/>`);
    case "leather": return pat(30, 30, `<circle cx="8" cy="9" r="6" fill="${W}0.05)"/><circle cx="22" cy="20" r="8" fill="${D}0.06)"/><circle cx="24" cy="5" r="3" fill="${W}0.04)"/>`);
    case "cordura": return pat(4, 4, `<path d="M0 0L4 4M4 0L0 4" stroke="${D}0.15)" stroke-width=".7"/>`);
    case "corduroy": return pat(6, 10, `<rect x="0" width="3" height="10" fill="${W}0.08)"/><rect x="3" width="3" height="10" fill="${D}0.1)"/>`);
    case "mesh": return pat(7, 7, `<circle cx="3.5" cy="3.5" r="1.7" fill="${D}0.38)"/>`);
    case "reflective": return pat(40, 40, `<path d="M-10 50L50 -10" stroke="${W}0.25)" stroke-width="12"/>`);
    case "nylon": return pat(60, 60, `<path d="M-10 70L70 -10" stroke="${W}0.06)" stroke-width="18"/>`);
    default: return null;
  }
}

function printPattern(id: string, z: ZoneStyle): string | null {
  const c2 = z.secondaryColor ?? (luminance(z.color) > 0.5 ? mix(z.color, "#000000", 0.35) : mix(z.color, "#ffffff", 0.3));
  const c3 = mix(z.color, c2, 0.5);
  switch (z.print) {
    case "stripes":
      return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="24" height="24"><rect y="0" width="24" height="9" fill="${c2}"/></pattern>`;
    case "check":
      return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="28" height="28"><rect width="28" height="12" fill="${c2}" opacity=".5"/><rect width="12" height="28" fill="${c2}" opacity=".5"/><path d="M0 20H28M20 0V28" stroke="${c3}" stroke-width="1"/></pattern>`;
    case "camo":
      return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="120" height="120"><path d="M10 20c20-14 40 6 30 22s-34 12-30-22z" fill="${c2}"/><path d="M70 10c22 2 36 20 22 34s-40 0-22-34z" fill="${c3}"/><path d="M40 70c18-10 44 0 36 20s-46 18-36-20z" fill="${c2}"/><path d="M95 80c14-6 28 8 20 22s-30 6-20-22z" fill="${c3}"/><path d="M5 85c12-4 22 10 14 20s-20 2-14-20z" fill="${c3}"/></pattern>`;
    case "dots":
      return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="18" height="18"><circle cx="9" cy="9" r="3.6" fill="${c2}"/></pattern>`;
    case "tiger_stripe":
      return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="80" height="60"><path d="M0 12c18 6 30-6 46 2s24 4 34-2M0 40c14-8 26 6 40 0s30 8 40 2" fill="none" stroke="${c2}" stroke-width="6" stroke-linecap="round"/></pattern>`;
    case "gradient":
      return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${z.color}" stop-opacity="0"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
    default:
      return null;
  }
}

function finishGradient(id: string, finish: ZoneStyle["finish"]): string | null {
  const g = (stops: [number, string, number][]) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
  switch (finish) {
    case "satin": return g([[0, "#fff", 0], [0.35, "#fff", 0.16], [0.55, "#fff", 0.02], [1, "#000", 0.08]]);
    case "gloss": return g([[0, "#fff", 0.05], [0.3, "#fff", 0.32], [0.38, "#fff", 0.04], [0.7, "#fff", 0.12], [1, "#000", 0.12]]);
    case "coated": return g([[0, "#fff", 0.04], [0.4, "#fff", 0.12], [1, "#000", 0.1]]);
    case "metallic": return g([[0, "#fff", 0.35], [0.25, "#000", 0.18], [0.5, "#fff", 0.4], [0.75, "#000", 0.2], [1, "#fff", 0.25]]);
    case "reflective": return g([[0, "#e9edf2", 0.45], [0.5, "#9aa3ad", 0.35], [1, "#e9edf2", 0.45]]);
    case "washed": return g([[0, "#fff", 0.14], [0.5, "#fff", 0.04], [1, "#fff", 0.12]]);
    case "brushed": return g([[0, "#fff", 0.06], [1, "#fff", 0.02]]);
    default: return null;
  }
}

// ----------------------------------------------------------------------------- composants
function sizeK(c: DesignComponent) {
  return c.size === "small" ? 0.72 : c.size === "large" ? 1.35 : 1;
}

function textBlock(text: string, a: Anchor, color: string, opts: { weight?: number; maxW?: number; maxH?: number; family?: string; spacing?: number; stroke?: string } = {}) {
  const t = escapeXml(text.toUpperCase());
  const maxW = opts.maxW ?? a.w;
  const maxH = opts.maxH ?? a.h;
  const size = Math.max(5, Math.min(maxH * 0.62, (maxW * 1.65) / Math.max(3, text.length)));
  const stroke = opts.stroke ? ` stroke="${opts.stroke}" stroke-width="${Math.max(0.4, size * 0.05)}" paint-order="stroke"` : "";
  return `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="${opts.family ?? "Arial Black, Helvetica Neue, Arial, sans-serif"}" font-weight="${opts.weight ?? 900}" font-size="${size.toFixed(1)}" letter-spacing="${opts.spacing ?? size * 0.06}" fill="${color}"${stroke}>${t}</text>`;
}

function drawComponent(c: DesignComponent, a: Anchor, ctx: { assets: Record<string, string>; idp: string; family: string }) {
  const k = sizeK(c);
  const w = a.w * k, h = a.h * k;
  const stroke = `stroke="rgba(12,12,14,.8)" stroke-width="1"`;
  const topstitch = (d: string) => `<path d="${d}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width=".8" stroke-dasharray="2.5 2"/>`;
  let body = "";
  switch (c.type) {
    case "pocket": {
      const st = c.pocketStyle ?? "patch";
      if (st === "kangaroo") {
        const d = `M${-w * 0.36} ${-h / 2} L${w * 0.36} ${-h / 2} L${w / 2} ${h / 2} L${-w / 2} ${h / 2} Z`;
        body = `<path d="${d}" fill="${c.color}" ${stroke}/><path d="M${-w * 0.36} ${-h / 2} Q${-w * 0.5} ${-h * 0.1} ${-w * 0.42} ${h * 0.28}M${w * 0.36} ${-h / 2} Q${w * 0.5} ${-h * 0.1} ${w * 0.42} ${h * 0.28}" fill="none" ${stroke}/>${topstitch(`M${-w * 0.33} ${-h / 2 + 4} L${w * 0.33} ${-h / 2 + 4}`)}`;
      } else if (st === "welt") {
        body = `<rect x="${-w * 0.45}" y="-3.5" width="${w * 0.9}" height="7" rx="1" fill="${c.color}" ${stroke}/><path d="M${-w * 0.42} 0 H${w * 0.42}" stroke="rgba(12,12,14,.8)" stroke-width=".8"/>`;
      } else if (st === "zip") {
        body = zipper({ x: -w * 0.45, y: 0 }, { x: w * 0.45, y: 0 }, c.color);
      } else if (st === "slant") {
        body = `<path d="M${-w / 2} ${-h / 2} Q${w * 0.1} ${-h * 0.2} ${w / 2} ${h / 2}" fill="none" stroke="${c.color}" stroke-width="2.5"/><path d="M${-w / 2} ${-h / 2} Q${w * 0.1} ${-h * 0.2} ${w / 2} ${h / 2}" fill="none" ${stroke}/>`;
      } else {
        const ph = st === "cargo" || st === "flap" ? h * 0.85 : h * 0.9;
        const pw = w * 0.9;
        const fill = st === "mesh" ? `url(#${ctx.idp}-mesh)` : c.color;
        body = `<rect x="${-pw / 2}" y="${-ph / 2 + h * 0.08}" width="${pw}" height="${ph}" rx="${st === "cargo" ? 3 : 2}" fill="${c.color}" ${stroke}/>`;
        if (st === "mesh") body += `<rect x="${-pw / 2}" y="${-ph / 2 + h * 0.08}" width="${pw}" height="${ph}" fill="${fill}"/>`;
        if (st === "cargo") body += `<rect x="${-pw / 2 - 3}" y="${-ph / 2 + h * 0.08 + 3}" width="3" height="${ph - 3}" fill="rgba(0,0,0,.3)" ${stroke}/><rect x="${pw / 2}" y="${-ph / 2 + h * 0.08 + 3}" width="3" height="${ph - 3}" fill="rgba(0,0,0,.3)" ${stroke}/>`;
        body += topstitch(`M${-pw / 2 + 3} ${-ph / 2 + h * 0.08 + 3} H${pw / 2 - 3} V${ph / 2 + h * 0.08 - 3} H${-pw / 2 + 3} Z`);
        if (st === "cargo" || st === "flap") {
          const fh = h * 0.3;
          body += `<path d="M${-pw / 2 - 2} ${-h / 2} H${pw / 2 + 2} V${-h / 2 + fh} Q0 ${-h / 2 + fh + 6} ${-pw / 2 - 2} ${-h / 2 + fh} Z" fill="${c.secondaryColor ?? c.color}" ${stroke}/>`;
          body += st === "cargo" ? snap({ x: -pw * 0.25, y: -h / 2 + fh - 5 }) + snap({ x: pw * 0.25, y: -h / 2 + fh - 5 }) : button({ x: 0, y: -h / 2 + fh - 2 });
        }
      }
      break;
    }
    case "logo_text":
      body = textBlock(c.text || "LOGO", { ...a, w, h }, c.color, { weight: 900 });
      break;
    case "embroidery":
      body = c.text
        ? textBlock(c.text, { ...a, w, h }, c.color, { weight: 700, family: "Georgia, serif", stroke: c.secondaryColor ?? mix(c.color, "#000", 0.5) })
        : `<circle r="${Math.min(w, h) * 0.42}" fill="${c.secondaryColor ?? "transparent"}" stroke="${c.color}" stroke-width="2.2" stroke-dasharray="1.2 .8"/><path d="M${-w * 0.18} 0 L0 ${-h * 0.22} L${w * 0.18} 0 L0 ${h * 0.22} Z" fill="${c.color}"/>`;
      break;
    case "print_graphic": {
      const shadow = c.secondaryColor ? `<g transform="translate(${2.5 * k} ${2.5 * k})">${textBlock(c.text || "GRAPHIC", { ...a, w, h }, c.secondaryColor, { weight: 900, spacing: 1 })}</g>` : "";
      body = shadow + textBlock(c.text || "GRAPHIC", { ...a, w, h }, c.color, { weight: 900, spacing: 1 });
      break;
    }
    case "patch": {
      const pw = Math.min(w, h * 1.8), ph = Math.min(h, pw * 0.7);
      body = `<rect x="${-pw / 2}" y="${-ph / 2}" width="${pw}" height="${ph}" rx="${ph * 0.25}" fill="${c.secondaryColor ?? "#1b1b1d"}" stroke="${c.color}" stroke-width="2"/>` + (c.text ? textBlock(c.text, { ...a, w: pw * 0.85, h: ph * 0.8 }, c.color) : "");
      break;
    }
    case "logo_image": {
      const url = c.assetId ? ctx.assets[c.assetId] : undefined;
      body = url
        ? `<image href="${escapeXml(url)}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`
        : `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="none" stroke="${c.color}" stroke-dasharray="3 2"/>${textBlock("logo", { ...a, w: w * 0.7, h: h * 0.5 }, c.color, { weight: 600 })}`;
      break;
    }
    case "reflective_tape": {
      const grad = `url(#${ctx.idp}-reflect)`;
      const bw = Math.max(w * 1.6, 30), th = 6 * k;
      body = `<rect x="${-bw / 2}" y="${-th - 3}" width="${bw}" height="${th}" fill="${grad}" ${stroke}/><rect x="${-bw / 2}" y="3" width="${bw}" height="${th}" fill="${grad}" ${stroke}/>`;
      break;
    }
    case "label": {
      const lw = Math.max(18, w * 0.8), lh = Math.max(9, h * 0.8);
      body = `<rect x="${-lw / 2}" y="${-lh / 2}" width="${lw}" height="${lh}" rx="1" fill="${c.color}" ${stroke}/>` + (c.text ? textBlock(c.text, { ...a, w: lw * 0.85, h: lh * 0.8 }, c.secondaryColor ?? (luminance(c.color) > 0.5 ? "#111" : "#eee"), { weight: 700 }) : `<path d="M${-lw * 0.3} 0 H${lw * 0.3}" stroke="${luminance(c.color) > 0.5 ? "#111" : "#eee"}" stroke-width="1"/>`);
      break;
    }
    case "drawcord":
      body = `<path d="M-6 ${-h / 2} q-3 ${h * 0.5} -2 ${h}M6 ${-h / 2} q3 ${h * 0.5} 2 ${h}" fill="none" stroke="${c.color}" stroke-width="3" stroke-linecap="round"/><rect x="-11" y="${h / 2 - 2}" width="5" height="10" rx="1.5" fill="#888"/><rect x="6" y="${h / 2 - 2}" width="5" height="10" rx="1.5" fill="#888"/>`;
      break;
    case "velcro_tab":
      body = `<rect x="${-w * 0.5}" y="-6" width="${w}" height="12" rx="4" fill="${c.color}" ${stroke}/><path d="M${-w * 0.38} -3 H${w * 0.38} M${-w * 0.38} 0 H${w * 0.38} M${-w * 0.38} 3 H${w * 0.38}" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>`;
      break;
    case "eyelets":
      body = [-1, 0, 1].map((i) => `<circle cx="${i * w * 0.3}" cy="0" r="${3.4 * k}" fill="none" stroke="${c.color}" stroke-width="2.2"/><circle cx="${i * w * 0.3}" cy="0" r="${1.6 * k}" fill="#141416"/>`).join("");
      break;
    case "zip_pull":
      body = `<rect x="-3.5" y="-2" width="7" height="${18 * k}" rx="2.5" fill="${c.color}" ${stroke}/><circle cx="0" cy="${14 * k}" r="1.6" fill="#141416"/>`;
      break;
    case "buckle":
      body = `<rect x="${-12 * k}" y="${-9 * k}" width="${24 * k}" height="${18 * k}" rx="3" fill="none" stroke="${c.color}" stroke-width="3.2"/><path d="M0 ${-9 * k} V${9 * k}" stroke="${c.color}" stroke-width="2.4"/>`;
      break;
    case "toggle":
      body = `<rect x="${-5 * k}" y="${-7 * k}" width="${10 * k}" height="${14 * k}" rx="3.5" fill="${c.color}" ${stroke}/>`;
      break;
  }
  const rot = a.rot ? ` rotate(${a.rot.toFixed(1)})` : "";
  return `<g data-component="${c.id}" transform="translate(${a.x.toFixed(1)} ${a.y.toFixed(1)})${rot}" class="nv-comp">${body}</g>`;
}

// ----------------------------------------------------------------------------- rendu
export function renderSpecSvg(spec: DesignSpec, view: View, opts: RenderOptions = {}): string {
  const idp = (opts.idPrefix ?? "nv").replace(/[^a-zA-Z0-9_-]/g, "");
  const g = geometryFor(spec, view);
  const styles = new Map(spec.zones.map((z) => [z.zone, z] as const));
  const defs: string[] = [];
  const layers: string[] = [];

  defs.push(
    `<linearGradient id="${idp}-shade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".09"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>`,
    `<linearGradient id="${idp}-reflect" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#dfe3e8"/><stop offset=".5" stop-color="#8f979f"/><stop offset="1" stop-color="#eef1f4"/></linearGradient>`,
    `<pattern id="${idp}-mesh" patternUnits="userSpaceOnUse" width="6" height="6"><circle cx="3" cy="3" r="1.5" fill="rgba(0,0,0,.4)"/></pattern>`,
    `<filter id="${idp}-shadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>`,
  );
  const madePatterns = new Set<string>();
  const zoneClips = new Map<ZoneId, string[]>();

  if (opts.background) layers.push(`<rect x="${VIEWBOX.x}" y="${VIEWBOX.y}" width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="${opts.background}"/>`);
  if (opts.shadow !== false) {
    layers.push(`<g transform="translate(5 9)" opacity=".28" filter="url(#${idp}-shadow)">${g.silhouette.map((d) => `<path d="${d}" fill="#000"/>`).join("")}</g>`);
  }

  g.shapes.forEach((s, i) => {
    const st = styles.get(s.zone);
    if (!st) return;
    const base = `${idp}-${s.zone}`;
    let clipAttr = "";
    if (s.clip) {
      const cid = `${base}-clip${i}`;
      defs.push(`<clipPath id="${cid}"><path d="${s.clip}"/></clipPath>`);
      clipAttr = ` clip-path="url(#${cid})"`;
    }
    zoneClips.set(s.zone, [...(zoneClips.get(s.zone) ?? []), s.d]);
    if (!madePatterns.has(s.zone)) {
      madePatterns.add(s.zone);
      const tp = texturePattern(`${base}-tex`, st.texture);
      if (tp) defs.push(tp);
      const pp = printPattern(`${base}-print`, st);
      if (pp) defs.push(pp);
      const fg = finishGradient(`${base}-fin`, st.finish);
      if (fg) defs.push(fg);
    }
    const parts = [
      `<path d="${s.d}" fill="${st.color}" class="nv-hit"/>`,
      st.print !== "none" ? `<path d="${s.d}" fill="url(#${base}-print)" pointer-events="none"/>` : "",
      texturePattern("x", st.texture) ? `<path d="${s.d}" fill="url(#${base}-tex)" pointer-events="none"/>` : "",
      st.finish !== "matte" ? `<path d="${s.d}" fill="url(#${base}-fin)" pointer-events="none"/>` : "",
      `<path d="${s.d}" fill="url(#${idp}-shade)" pointer-events="none"/>`,
      `<path d="${s.d}" fill="none" stroke="rgba(12,12,14,.85)" stroke-width="1.25" stroke-linejoin="round" pointer-events="none"/>`,
    ].join("");
    layers.push(`<g data-zone="${s.zone}"${clipAttr}>${parts}</g>`);
  });

  // Détails découpés (matelassage, côtes)
  for (const cd of g.clippedDetails ?? []) {
    const paths = zoneClips.get(cd.zone);
    if (!paths) continue;
    const cid = `${idp}-zc-${cd.zone}`;
    if (!defs.some((d) => d.includes(`id="${cid}"`))) defs.push(`<clipPath id="${cid}">${paths.map((d) => `<path d="${d}"/>`).join("")}</clipPath>`);
    layers.push(`<g clip-path="url(#${cid})" pointer-events="none">${cd.content}</g>`);
  }

  // Surpiqûres décoratives : trait pointillé fin, en retrait de ~3 px à l'intérieur de chaque pièce
  if (spec.stitching.visible) {
    const col = spec.stitching.color;
    g.shapes.forEach((s, i) => {
      if (!styles.has(s.zone)) return;
      const mid = `${idp}-stm${i}`, cid = `${idp}-stc${i}`;
      defs.push(`<clipPath id="${cid}"><path d="${s.d}"/></clipPath>`);
      const rings = spec.stitching.style === "double" ? [[8, 5.6], [14, 11.6]] : [[8, 5.6]];
      defs.push(`<mask id="${mid}">${rings.map(([o, i2]) => `<path d="${s.d}" fill="none" stroke="#fff" stroke-width="${o}"/><path d="${s.d}" fill="none" stroke="#000" stroke-width="${i2}"/>`).join("")}</mask>`);
      const sw = spec.stitching.style === "contrast" ? 1 : 0.85;
      layers.push(`<g clip-path="url(#${cid})" pointer-events="none"><path d="${s.d}" fill="none" stroke="${col}" stroke-width="16" stroke-dasharray="3.2 2.4" mask="url(#${mid})" opacity="${sw}"/></g>`);
    });
  }

  layers.push(`<g pointer-events="none">${g.details.join("")}</g>`);

  const fam = FAMILY_OF[spec.category];
  for (const c of spec.components) {
    if (c.view !== view) continue;
    const a = g.anchors[c.placement];
    if (!a) continue;
    layers.push(drawComponent(c, a, { assets: opts.assets ?? {}, idp, family: fam }));
  }

  // Surbrillance de la sélection (éditeur)
  const sel = opts.selected;
  if (sel?.kind === "zone") {
    for (const s of g.shapes.filter((x) => x.zone === sel.id)) {
      const clip = s.clip ? ` clip-path="url(#${idp}-selclip-${s.zone})"` : "";
      if (s.clip && !defs.some((d) => d.includes(`${idp}-selclip-${s.zone}"`))) defs.push(`<clipPath id="${idp}-selclip-${s.zone}"><path d="${s.clip}"/></clipPath>`);
      layers.push(`<g${clip} pointer-events="none"><path d="${s.d}" fill="rgba(214,185,140,.14)" stroke="#d6b98c" stroke-width="2.4" stroke-dasharray="6 4" class="nv-sel"/></g>`);
    }
  } else if (sel?.kind === "component") {
    const c = spec.components.find((x) => x.id === sel.id);
    const a = c && c.view === view ? g.anchors[c.placement] : undefined;
    if (a && c) {
      const k = sizeK(c);
      const w = Math.max(24, a.w * k + 10), h = Math.max(18, a.h * k + 10);
      layers.push(`<g transform="translate(${a.x} ${a.y})${a.rot ? ` rotate(${a.rot})` : ""}" pointer-events="none"><path d="${roundRect(-w / 2, -h / 2, w, h, 4)}" fill="none" stroke="#d6b98c" stroke-width="2" stroke-dasharray="5 3" class="nv-sel"/></g>`);
    }
  }

  const size = opts.width ? ` width="${opts.width}" height="${opts.height ?? Math.round((opts.width * VIEWBOX.h) / VIEWBOX.w)}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}"${size} data-view="${view}"><defs>${defs.join("")}</defs>${layers.join("")}</svg>`;
}

/** Liste des emplacements réellement disponibles pour une spec et une vue. */
export function availablePlacements(spec: DesignSpec, view: View) {
  return Object.keys(geometryFor(spec, view).anchors);
}

export { strokeLine };

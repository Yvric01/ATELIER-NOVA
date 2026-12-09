/** Gabarits paramétriques des ACCESSOIRES DE TÊTE et des SACS. */
import type { DesignSpec, Placement } from "../spec";
import { defaultBag, defaultHeadwear } from "../defaults";
import { type Anchor, type Geometry, type ZoneShape, P, Path, line, rect, roundRect, strokeLine } from "./geom";
import { zipper } from "./top";

const CX = 200;

export function headwearGeometry(spec: DesignSpec, view: "front" | "back"): Geometry {
  const h = spec.headwear ?? defaultHeadwear(spec.category);
  const shapes: ZoneShape[] = [];
  const details: string[] = [];
  const clippedDetails: { zone: "crown" | "cuff_band"; content: string }[] = [];
  const anchors: Partial<Record<Placement, Anchor>> = {};
  const silhouette: string[] = [];
  const k = 1 + spec.adjust.width * 0.12;

  if (spec.category === "beanie") {
    const top = { short: 170, regular: 128, slouchy: 82 }[h.height] - spec.adjust.length * 30;
    const base = 330, wH = 96 * k;
    const crown = new Path().M(P(CX - wH, base)).L(P(CX - wH + 2, top + 110))
      .C(P(CX - wH + 6, top + 10), P(CX - 40, top), P(CX, top))
      .C(P(CX + 40, top), P(CX + wH - 6, top + 10), P(CX + wH - 2, top + 110)).L(P(CX + wH, base)).Z().toString();
    shapes.push({ zone: "crown", d: crown });
    silhouette.push(crown);
    const ribs: string[] = [];
    for (let x = CX - wH; x <= CX + wH; x += 7) ribs.push(strokeLine(line(P(x, top - 10), P(x, base)), { width: 0.45 }));
    clippedDetails.push({ zone: "crown", content: ribs.join("") });
    if (h.height === "slouchy") details.push(strokeLine(new Path().M(P(CX - wH + 10, top + 70)).Q(P(CX + 10, top + 100), P(CX + wH - 12, top + 60)).toString(), { width: 0.7 }));
    if (h.cuff) {
      const cuff = roundRect(CX - wH - 6, base - 62, (wH + 6) * 2, 66, 8);
      shapes.push({ zone: "cuff_band", d: cuff });
      silhouette.push(cuff);
      const r2: string[] = [];
      for (let x = CX - wH - 6; x <= CX + wH + 6; x += 6) r2.push(strokeLine(line(P(x, base - 64), P(x, base + 6)), { width: 0.45 }));
      clippedDetails.push({ zone: "cuff_band", content: r2.join("") });
    }
    if (h.pompom) {
      const pp = `M${CX - 34} ${top - 22} a34 30 0 1 0 68 0 a34 30 0 1 0 -68 0 Z`;
      shapes.push({ zone: "pompom", d: pp });
      silhouette.push(pp);
    }
    anchors.front_center = { x: CX, y: h.cuff ? base - 30 : base - 60, w: 70, h: 36 };
    anchors.cuff_front = { x: CX, y: base - 30, w: 80, h: 34 };
    anchors.side = { x: CX + wH * 0.62, y: base - 30, w: 30, h: 26 };
    anchors.top = { x: CX, y: top + 40, w: 50, h: 30 };
    anchors.back_center = { x: CX, y: base - 30, w: 60, h: 30 };
  } else if (spec.category === "balaclava") {
    const neckW = 118 * k;
    const shell = new Path().M(P(CX - neckW, 470)).Q(P(CX - neckW + 6, 380), P(CX - 86, 330)).L(P(CX - 90, 200))
      .C(P(CX - 90, 110), P(CX - 50, 62), P(CX, 62)).C(P(CX + 50, 62), P(CX + 90, 110), P(CX + 90, 200))
      .L(P(CX + 86, 330)).Q(P(CX + neckW - 6, 380), P(CX + neckW, 470)).Q(P(CX, 486), P(CX - neckW, 470)).Z().toString();
    shapes.push({ zone: "crown", d: shell });
    silhouette.push(shell);
    if (view === "front") {
      let hole = "";
      if (h.faceOpening === "eyes") hole = roundRect(CX - 56, 176, 112, 40, 18);
      else if (h.faceOpening === "full_face") hole = `M${CX - 50} 232 a50 66 0 1 0 100 0 a50 66 0 1 0 -100 0 Z`;
      else hole = `M${CX - 62} 240 a62 92 0 1 0 124 0 a62 92 0 1 0 -124 0 Z`;
      const trimD = h.faceOpening === "eyes" ? roundRect(CX - 64, 168, 128, 56, 24) : h.faceOpening === "full_face" ? `M${CX - 58} 232 a58 74 0 1 0 116 0 a58 74 0 1 0 -116 0 Z` : "";
      if (trimD) shapes.push({ zone: "face_trim", d: trimD });
      details.push(`<path d="${hole}" fill="#141416" stroke="rgba(12,12,14,.8)" stroke-width="1"/>`);
    } else {
      details.push(strokeLine(line(P(CX, 64), P(CX, 470))));
    }
    anchors.front_center = { x: CX, y: 400, w: 70, h: 40 };
    anchors.side = { x: CX + 70, y: 300, w: 30, h: 30 };
    anchors.top = { x: CX, y: 110, w: 50, h: 26 };
    anchors.back_center = { x: CX, y: 380, w: 70, h: 40 };
  } else if (spec.category === "cap") {
    const w = 120 * k, base = 300;
    const crown = new Path().M(P(CX - w, base)).C(P(CX - w, 190), P(CX - 70, 150), P(CX, 150)).C(P(CX + 70, 150), P(CX + w, 190), P(CX + w, base)).Z().toString();
    shapes.push({ zone: "crown", d: crown });
    silhouette.push(crown);
    for (const x of [-0.55, 0, 0.55]) details.push(strokeLine(new Path().M(P(CX, 152)).Q(P(CX + x * w * 0.9, 190), P(CX + x * w * 1.05, base)).toString(), { dash: x === 0 ? undefined : "3 2.5", width: 0.8 }));
    details.push(`<ellipse cx="${CX}" cy="152" rx="9" ry="5" fill="rgba(0,0,0,.3)" stroke="rgba(12,12,14,.8)"/>`);
    if (view === "front") {
      const flat = h.brim === "flat";
      const brim = new Path().M(P(CX - w - 4, base)).Q(P(CX, base + (flat ? 30 : 66)), P(CX + w + 4, base)).Q(P(CX, base + (flat ? 14 : 22)), P(CX - w - 4, base)).Z().toString();
      shapes.push({ zone: "brim", d: brim });
      silhouette.push(brim);
      for (const o of [8, 16]) details.push(strokeLine(new Path().M(P(CX - w + 10, base + 4)).Q(P(CX, base + (flat ? 22 : 54) - o * 0.5), P(CX + w - 10, base + 4)).toString(), { dash: "3 2.5", width: 0.6 }));
    } else {
      details.push(`<path d="M${CX - 34} ${base} Q${CX} ${base - 58} ${CX + 34} ${base} Z" fill="#141416"/>`);
      details.push(`<rect x="${CX - 46}" y="${base - 12}" width="92" height="12" rx="3" fill="rgba(0,0,0,.35)" stroke="rgba(12,12,14,.8)"/>`);
    }
    anchors.front_center = { x: CX, y: 232, w: 110, h: 54 };
    anchors.side = { x: CX + w * 0.7, y: 250, w: 34, h: 28 };
    anchors.top = { x: CX, y: 175, w: 40, h: 20 };
    anchors.back_center = { x: CX, y: 220, w: 90, h: 40 };
  } else {
    // Bob
    const w = 88 * k, base = 300;
    const crown = new Path().M(P(CX - w, base)).L(P(CX - w + 14, 180)).C(P(CX - w + 18, 150), P(CX - 30, 146), P(CX, 146)).C(P(CX + 30, 146), P(CX + w - 18, 150), P(CX + w - 14, 180)).L(P(CX + w, base)).Z().toString();
    const brimW = h.brim === "wide" ? 150 : 128;
    const brim = new Path().M(P(CX - w, base - 4)).L(P(CX - brimW, base + 58)).Q(P(CX, base + 84), P(CX + brimW, base + 58)).L(P(CX + w, base - 4)).Q(P(CX, base + 8), P(CX - w, base - 4)).Z().toString();
    shapes.push({ zone: "brim", d: brim }, { zone: "crown", d: crown });
    silhouette.push(brim, crown);
    for (const o of [12, 24, 36]) details.push(strokeLine(new Path().M(P(CX - w - o * 0.95, base + o * 0.42)).Q(P(CX, base + 8 + o * 0.7), P(CX + w + o * 0.95, base + o * 0.42)).toString(), { dash: "3 2.5", width: 0.6 }));
    details.push(strokeLine(line(P(CX - w + 8, 186), P(CX + w - 8, 186)), { dash: "3 2.5", width: 0.6 }));
    anchors.front_center = { x: CX, y: 240, w: 100, h: 50 };
    anchors.side = { x: CX + w * 0.7, y: 250, w: 30, h: 26 };
    anchors.top = { x: CX, y: 165, w: 40, h: 16 };
    anchors.back_center = { x: CX, y: 240, w: 90, h: 40 };
  }
  return { shapes, details, anchors, silhouette, clippedDetails };
}

export function bagGeometry(spec: DesignSpec, view: "front" | "back"): Geometry {
  const b = spec.bag ?? defaultBag(spec.category);
  const shapes: ZoneShape[] = [];
  const details: string[] = [];
  const anchors: Partial<Record<Placement, Anchor>> = {};
  const silhouette: string[] = [];
  const s = { small: 0.82, medium: 1, large: 1.14 }[b.size] * (1 + spec.adjust.width * 0.12);

  if (spec.category === "tote") {
    const w = 118 * s, top = 190, bottom = Math.min(495, 190 + 260 * s * (1 + spec.adjust.length * 0.12));
    const handles = new Path()
      .M(P(CX - 74, top + 4)).C(P(CX - 74, 40), P(CX + 74, 40), P(CX + 74, top + 4)).L(P(CX + 60, top + 4))
      .C(P(CX + 60, 58), P(CX - 60, 58), P(CX - 60, top + 4)).Z().toString();
    shapes.push({ zone: "straps", d: handles });
    const body = new Path().M(P(CX - w, top)).L(P(CX + w, top)).L(P(CX + w + 8, bottom)).L(P(CX - w - 8, bottom)).Z().toString();
    shapes.push({ zone: "bag_body", d: body });
    shapes.push({ zone: "bag_bottom", d: body, clip: rect(0, bottom - 42, 400, 60) });
    silhouette.push(handles, body);
    if (b.frontPocket && view === "front") {
      const pk = rect(CX - w * 0.62, top + 120, w * 1.24, bottom - top - 160);
      shapes.push({ zone: "bag_front", d: pk });
    }
    details.push(strokeLine(line(P(CX - w + 6, top + 10), P(CX + w - 6, top + 10)), { dash: "3 2.5", width: 0.8 }));
    if (b.closure === "zip") details.push(zipper(P(CX - w * 0.7, top + 2), P(CX + w * 0.7, top + 2), "#17171a"));
    for (const x of [CX - 67, CX + 67]) details.push(`<rect x="${x - 9}" y="${top}" width="18" height="34" fill="rgba(0,0,0,.18)" stroke="rgba(12,12,14,.8)" stroke-width=".9"/>`);
    anchors.front_center = { x: CX, y: (top + bottom) / 2, w: w * 1.3, h: 120 };
    anchors.side = { x: CX + w * 0.72, y: bottom - 70, w: 30, h: 30 };
    anchors.top = { x: CX, y: top + 24, w: 80, h: 14 };
    anchors.strap = { x: CX, y: 64, w: 40, h: 12 };
    anchors.back_center = { x: CX, y: (top + bottom) / 2, w: w * 1.3, h: 120 };
  } else if (spec.category === "backpack") {
    const w = 104 * s, top = 92, bottom = Math.min(490, 92 + 360 * s * (1 + spec.adjust.length * 0.1));
    const body = new Path().M(P(CX - w, bottom - 14)).L(P(CX - w, top + 70)).C(P(CX - w, top + 6), P(CX - 40, top - 4), P(CX, top - 4)).C(P(CX + 40, top - 4), P(CX + w, top + 6), P(CX + w, top + 70)).L(P(CX + w, bottom - 14)).Q(P(CX + w, bottom), P(CX + w - 14, bottom)).L(P(CX - w + 14, bottom)).Q(P(CX - w, bottom), P(CX - w, bottom - 14)).Z().toString();
    const handle = new Path().M(P(CX - 26, top + 2)).C(P(CX - 26, top - 44), P(CX + 26, top - 44), P(CX + 26, top + 2)).L(P(CX + 17, top + 2)).C(P(CX + 17, top - 32), P(CX - 17, top - 32), P(CX - 17, top + 2)).Z().toString();
    if (view === "back") {
      const strap = (sg: 1 | -1) => new Path().M(P(CX + sg * 30, top + 24)).C(P(CX + sg * 62, top + 70), P(CX + sg * 86, top + 150), P(CX + sg * 84, bottom - 40)).L(P(CX + sg * 58, bottom - 40)).C(P(CX + sg * 60, top + 160), P(CX + sg * 40, top + 80), P(CX + sg * 10, top + 30)).Z().toString();
      shapes.push({ zone: "bag_body", d: body }, { zone: "straps", d: `${handle} ${strap(-1)} ${strap(1)}` });
      shapes.push({ zone: "bag_bottom", d: body, clip: rect(0, bottom - 36, 400, 60) });
      details.push(`<path d="${roundRect(CX - w + 26, top + 60, (w - 26) * 2, bottom - top - 110, 22)}" fill="rgba(0,0,0,.12)" stroke="rgba(12,12,14,.6)" stroke-dasharray="3 2.5"/>`);
    } else {
      if (b.sidePockets) {
        const sp = (sg: 1 | -1) => roundRect(sg === 1 ? CX + w - 8 : CX - w - 14, bottom - 150, 22, 120, 8);
        shapes.push({ zone: "bag_front", d: `${sp(-1)} ${sp(1)}` });
      }
      shapes.push({ zone: "straps", d: handle }, { zone: "bag_body", d: body });
      shapes.push({ zone: "bag_bottom", d: body, clip: rect(0, bottom - 36, 400, 60) });
      if (b.frontPocket) shapes.push({ zone: "bag_front", d: roundRect(CX - w * 0.74, bottom - 170, w * 1.48, 140, 26) });
      if (b.closure === "zip" || b.closure === "flap") details.push(`<path d="M${CX - w + 10} ${top + 90} C${CX - w + 12} ${top + 22} ${CX - 30} ${top + 12} ${CX} ${top + 12} C${CX + 30} ${top + 12} ${CX + w - 12} ${top + 22} ${CX + w - 10} ${top + 90}" fill="none" stroke="#17171a" stroke-width="4.5"/>`);
      if (b.frontPocket) details.push(zipper(P(CX - w * 0.6, bottom - 156), P(CX + w * 0.6, bottom - 156), "#17171a"));
    }
    silhouette.push(body, handle);
    anchors.front_center = { x: CX, y: b.frontPocket ? bottom - 98 : (top + bottom) / 2, w: w * 1.1, h: 70 };
    anchors.top = { x: CX, y: top + 50, w: 60, h: 24 };
    anchors.side = { x: CX + w - 2, y: bottom - 100, w: 20, h: 40 };
    anchors.strap = { x: CX + 60, y: top + 150, w: 18, h: 40 };
    anchors.back_center = { x: CX, y: top + 110, w: 80, h: 40 };
  } else {
    // Bandoulière
    const w = 104 * s, top = 236, bottom = top + 136 * s * (1 + spec.adjust.length * 0.1);
    const body = roundRect(CX - w, top, w * 2, bottom - top, 26);
    const strap = new Path().M(P(CX - w + 8, top + 8)).L(P(CX - 60, 22)).L(P(CX - 40, 18)).L(P(CX - w + 26, top + 4)).Z().toString()
      + " " + new Path().M(P(CX + w - 8, top + 8)).L(P(CX + 60, 22)).L(P(CX + 40, 18)).L(P(CX + w - 26, top + 4)).Z().toString()
      + " " + new Path().M(P(CX - 60, 22)).Q(P(CX, 2), P(CX + 60, 22)).L(P(CX + 40, 18)).Q(P(CX, 10), P(CX - 40, 18)).Z().toString();
    shapes.push({ zone: "straps", d: strap }, { zone: "bag_body", d: body });
    shapes.push({ zone: "bag_bottom", d: body, clip: rect(0, bottom - 26, 400, 60) });
    silhouette.push(strap, body);
    if (view === "front") {
      const flapBottom = top + (bottom - top) * 0.66;
      const flap = new Path().M(P(CX - w, top + 24)).Q(P(CX - w, top), P(CX - w + 24, top)).L(P(CX + w - 24, top)).Q(P(CX + w, top), P(CX + w, top + 24)).L(P(CX + w, flapBottom - 30)).Q(P(CX + w, flapBottom), P(CX + w - 30, flapBottom)).L(P(CX - w + 30, flapBottom)).Q(P(CX - w, flapBottom), P(CX - w, flapBottom - 30)).Z().toString();
      shapes.push({ zone: "flap", d: flap });
      details.push(`<rect x="${CX - 14}" y="${flapBottom - 10}" width="28" height="18" rx="4" fill="#c9c6bf" stroke="#3a3a3d"/>`);
      anchors.flap = { x: CX, y: top + (flapBottom - top) * 0.45, w: w * 1.2, h: 40 };
    }
    details.push(`<rect x="${CX - 52}" y="40" width="20" height="14" rx="2" fill="none" stroke="#c9c6bf" stroke-width="3" transform="rotate(-18 ${CX - 42} 47)"/>`);
    anchors.front_center = { x: CX, y: (top + bottom) / 2 + 14, w: w * 1.2, h: 50 };
    anchors.side = { x: CX + w - 10, y: bottom - 30, w: 22, h: 22 };
    anchors.top = { x: CX, y: top + 10, w: 60, h: 14 };
    anchors.strap = { x: CX - 64, y: 120, w: 16, h: 36, rot: 30 };
    anchors.back_center = { x: CX, y: (top + bottom) / 2, w: w * 1.2, h: 60 };
  }
  return { shapes, details, anchors, silhouette };
}

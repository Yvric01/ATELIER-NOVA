/** Gabarit paramétrique des BAS (pantalon, cargo, jogging, short). */
import type { DesignSpec, Placement } from "../spec";
import { defaultBottom } from "../defaults";
import { type Anchor, type Geometry, type ZoneShape, P, Path, line, poly, rect, strokeLine } from "./geom";

const CX = 200;
const FIT_K = { slim: 0.9, regular: 1, relaxed: 1.1, oversized: 1.2 } as const;

export function bottomGeometry(spec: DesignSpec, view: "front" | "back"): Geometry {
  const b = spec.bottom ?? defaultBottom(spec.category);
  const k = FIT_K[spec.fit] * (1 + spec.adjust.width * 0.15);
  const waistY = 40;
  const wbH = b.waistband === "belt_loops" ? 22 : 28;
  const ww = 72 * k;
  const hipY = 120;
  const hipW = 86 * k * (b.legShape === "baggy" ? 1.08 : 1);
  const rise = b.legShape === "baggy" ? 150 : 128;
  const crotchY = waistY + rise;
  const fullHem = 505;
  const hemWHalf = { skinny: 18, straight: 27, tapered: 21, wide: 40, baggy: 42 }[b.legShape] * Math.sqrt(k);
  const hemCenter = hipW * 0.5 + (b.legShape === "wide" ? 12 : b.legShape === "baggy" ? 8 : 0);
  const Lfull = fullHem - waistY;
  const lengthFrac = { short: 0.36, knee: 0.52, cropped: 0.82, full: 1 }[b.length];
  const hemY = Math.min(fullHem, waistY + Lfull * lengthFrac * (1 + spec.adjust.length * 0.12));

  // Profil de jambe complet, coupé à hemY
  const outerAt = (y: number) => {
    const t = Math.max(0, Math.min(1, (y - hipY) / (fullHem - hipY)));
    return hipW + (hemCenter + hemWHalf - hipW) * t;
  };
  const innerAt = (y: number) => {
    const t = Math.max(0, Math.min(1, (y - crotchY) / (fullHem - crotchY)));
    return 3 + (hemCenter - hemWHalf - 3) * t;
  };
  const cuffH = b.hem === "ribbed_cuff" ? 26 : 0;
  const legBottom = hemY - cuffH;
  const bulge = b.legShape === "baggy" ? 14 : b.legShape === "wide" ? 4 : 0;

  const legs = new Path()
    .M(P(CX - ww, waistY + wbH))
    .Q(P(CX - hipW - 2, waistY + 50), P(CX - hipW, hipY))
    .Q(P(CX - outerAt((hipY + legBottom) / 2) - bulge, (hipY + legBottom) / 2), P(CX - outerAt(legBottom), legBottom))
    .L(P(CX - innerAt(legBottom), legBottom))
    .Q(P(CX - innerAt((crotchY + legBottom) / 2) + bulge * 0.4, (crotchY + legBottom) / 2), P(CX - 3, crotchY))
    .Q(P(CX, crotchY - 6), P(CX + 3, crotchY))
    .Q(P(CX + innerAt((crotchY + legBottom) / 2) - bulge * 0.4, (crotchY + legBottom) / 2), P(CX + innerAt(legBottom), legBottom))
    .L(P(CX + outerAt(legBottom), legBottom))
    .Q(P(CX + outerAt((hipY + legBottom) / 2) + bulge, (hipY + legBottom) / 2), P(CX + hipW, hipY))
    .Q(P(CX + hipW + 2, waistY + 50), P(CX + ww, waistY + wbH))
    .Z()
    .toString();

  const shapes: ZoneShape[] = [{ zone: "legs", d: legs }];
  const silhouette = [legs];
  const details: string[] = [];
  const anchors: Partial<Record<Placement, Anchor>> = {};

  if (b.kneePanels && hemY > waistY + Lfull * 0.62) {
    const ky = waistY + Lfull * 0.56;
    shapes.push({ zone: "knee_panels", d: legs, clip: rect(0, ky - 32, 400, 64) });
  }
  if (b.sideStripe) {
    const stripe = (s: 1 | -1) =>
      new Path()
        .M(P(CX + s * (ww - 2), waistY + wbH))
        .Q(P(CX + s * (hipW - 1), waistY + 50), P(CX + s * hipW, hipY))
        .L(P(CX + s * outerAt(legBottom), legBottom))
        .L(P(CX + s * (outerAt(legBottom) - 11), legBottom))
        .L(P(CX + s * (hipW - 11), hipY))
        .Q(P(CX + s * (hipW - 12), waistY + 52), P(CX + s * (ww - 12), waistY + wbH))
        .Z()
        .toString();
    shapes.push({ zone: "side_stripe", d: `${stripe(-1)} ${stripe(1)}` });
  }
  if (cuffH) {
    const g = 3;
    const cuff = (s: 1 | -1) =>
      poly(
        P(CX + s * (outerAt(legBottom) - g), legBottom), P(CX + s * (innerAt(legBottom) + g), legBottom),
        P(CX + s * (innerAt(legBottom) + g + 1), hemY), P(CX + s * (outerAt(legBottom) - g - 1), hemY),
      );
    const d = `${cuff(-1)} ${cuff(1)}`;
    shapes.push({ zone: "leg_cuffs", d });
    silhouette.push(d);
  }

  // Ceinture
  const wb = new Path().M(P(CX - ww, waistY)).Q(P(CX, waistY + 4), P(CX + ww, waistY)).L(P(CX + ww, waistY + wbH)).Q(P(CX, waistY + wbH + 4), P(CX - ww, waistY + wbH)).Z().toString();
  shapes.push({ zone: "waistband", d: wb });
  silhouette.push(wb);

  if (b.waistband === "elastic_drawcord" || b.waistband === "elastic") {
    for (let x = CX - ww + 8; x < CX + ww - 4; x += 9) details.push(strokeLine(line(P(x, waistY + 4), P(x + 1, waistY + wbH - 3)), { width: 0.5 }));
    if (b.waistband === "elastic_drawcord" && view === "front") {
      for (const s of [-1, 1]) {
        const a = P(CX + s * 9, waistY + wbH - 6);
        details.push(`<circle cx="${a.x}" cy="${a.y}" r="3" fill="none" stroke="#b5b1a8" stroke-width="1.5"/>`);
        details.push(`<path d="M${a.x} ${a.y} Q${a.x + s * 6} ${a.y + 30} ${a.x + s * 3} ${a.y + 62}" fill="none" stroke="#e7e2d6" stroke-width="3" stroke-linecap="round"/>`);
        details.push(`<rect x="${a.x + s * 3 - 2.5}" y="${a.y + 60}" width="5" height="11" rx="1.5" fill="#8d8a84"/>`);
      }
    }
  } else {
    // passants + bouton + braguette
    for (const x of [CX - ww + 14, CX - ww * 0.4, CX + ww * 0.4, CX + ww - 14]) {
      details.push(`<rect x="${x - 3}" y="${waistY - 2}" width="6" height="${wbH + 6}" rx="1.5" fill="rgba(0,0,0,0.25)" stroke="rgba(12,12,14,.75)" stroke-width=".9"/>`);
    }
    if (view === "front") {
      details.push(`<circle cx="${CX}" cy="${waistY + wbH / 2}" r="4.5" fill="#c9c4b8" stroke="rgba(12,12,14,.8)"/>`);
      details.push(strokeLine(new Path().M(P(CX + 14, waistY + wbH)).L(P(CX + 14, crotchY - 28)).Q(P(CX + 14, crotchY - 12), P(CX + 2, crotchY - 10)).toString(), { dash: "3 2.5", width: 0.9 }));
    }
  }

  if (view === "front") {
    // poches italiennes en biais
    for (const s of [-1, 1]) {
      details.push(strokeLine(new Path().M(P(CX + s * (ww - 26), waistY + wbH)).Q(P(CX + s * (ww - 18), waistY + 62), P(CX + s * (hipW - 1), waistY + 74)).toString()));
    }
    details.push(strokeLine(line(P(CX, waistY + wbH), P(CX, crotchY - 8)), { width: 0.8 }));
  } else {
    // empiècement dos + couture milieu
    details.push(strokeLine(new Path().M(P(CX - ww - 4, waistY + wbH + 26)).Q(P(CX - 20, waistY + wbH + 34), P(CX, waistY + wbH + 50)).Q(P(CX + 20, waistY + wbH + 34), P(CX + ww + 4, waistY + wbH + 26)).toString()));
    details.push(strokeLine(line(P(CX, waistY + wbH), P(CX, crotchY - 4)), { width: 0.8 }));
  }
  if (b.hem === "toggle" || b.hem === "elastic") {
    for (const s of [-1, 1]) {
      const y = legBottom - 8;
      details.push(strokeLine(line(P(CX + s * innerAt(y), y), P(CX + s * outerAt(y), y)), { dash: "3 2.5", width: 0.8 }));
      if (b.hem === "toggle") {
        const x = CX + s * (outerAt(y) - 6);
        details.push(`<path d="M${x} ${y} l${s * 4} 16" stroke="#d9d4c7" stroke-width="2.2" stroke-linecap="round"/><rect x="${x + s * 4 - 4}" y="${y + 14}" width="8" height="10" rx="2.5" fill="#2a2a2d" stroke="#888" stroke-width=".7"/>`);
      }
    }
  }
  // pli de genou / couture d'entrejambe
  const midY = (crotchY + legBottom) / 2;
  if (b.legShape === "baggy") {
    for (const s of [-1, 1]) details.push(strokeLine(new Path().M(P(CX + s * (hemCenter - 6), midY - 30)).Q(P(CX + s * (hemCenter + 4), midY), P(CX + s * (hemCenter - 2), midY + 40)).toString(), { width: 0.6 }));
  }

  // Ancres (vue de face : gauche du porteur à droite de l'image)
  const R = view === "front" ? 1 : -1;
  const thighY = Math.min(crotchY + 46, legBottom - 40);
  const thighX = (s: number) => CX + s * (outerAt(thighY) - 18);
  const kneeY = Math.min(waistY + Lfull * 0.56, legBottom - 30);
  if (view === "front") {
    anchors.hip_left = { x: CX + R * (hipW * 0.62), y: waistY + 66, w: 36, h: 30 };
    anchors.hip_right = { x: CX - R * (hipW * 0.62), y: waistY + 66, w: 36, h: 30 };
  } else {
    anchors.back_pocket_left = { x: CX - (ww * 0.5), y: waistY + wbH + 66, w: 46, h: 52 };
    anchors.back_pocket_right = { x: CX + ww * 0.5, y: waistY + wbH + 66, w: 46, h: 52 };
    anchors.back_upper = { x: CX, y: waistY + wbH / 2, w: 40, h: 14 };
  }
  anchors.thigh_left = { x: thighX(R), y: thighY + 28, w: 50, h: 62 };
  anchors.thigh_right = { x: thighX(-R), y: thighY + 28, w: 50, h: 62 };
  anchors.knee_left = { x: CX + R * hemCenter * 1.02, y: kneeY, w: 40, h: 30 };
  anchors.knee_right = { x: CX - R * hemCenter * 1.02, y: kneeY, w: 40, h: 30 };
  anchors.ankle_left = { x: CX + R * (hemCenter + 2), y: legBottom - 26, w: 30, h: 18 };
  anchors.ankle_right = { x: CX - R * (hemCenter + 2), y: legBottom - 26, w: 30, h: 18 };

  return { shapes, details, anchors, silhouette };
}

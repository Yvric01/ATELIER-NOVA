/**
 * Gabarit paramétrique des HAUTS (T-shirt, polo, débardeur, sweat, hoodie,
 * veste, bomber, doudoune). Repère : centre x = 200, vue de face ou de dos.
 * Convention des dessins à plat : en vue de face, la gauche du porteur
 * apparaît à droite de l'image ; en vue de dos, elle apparaît à gauche.
 */
import type { DesignSpec, Placement, ZoneId } from "../spec";
import { defaultTop } from "../defaults";
import {
  type Anchor, type Geometry, type Pt, type ZoneShape,
  P, Path, add, line, mirror, mul, poly, rect, strokeLine, sub, len, norm,
} from "./geom";

const CX = 200;
const FIT_K = { slim: 0.9, regular: 1, relaxed: 1.1, oversized: 1.22 } as const;

export function topGeometry(spec: DesignSpec, view: "front" | "back"): Geometry {
  const t = spec.top ?? defaultTop(spec.category);
  const cat = spec.category;
  const outer = cat === "jacket" || cat === "bomber" || cat === "puffer";
  let k = FIT_K[spec.fit] * (1 + spec.adjust.width * 0.15);
  if (outer) k *= 1.06;
  if (cat === "puffer") k *= 1.07;

  const hasHood = t.neckline === "hood" || t.hood !== "none";
  const raglan = t.sleeveConstruction === "raglan";
  const drop = t.sleeveConstruction === "drop_shoulder";
  const noSleeve = t.sleeve === "none";

  const neckHalf = hasHood ? 34 : outer ? 32 : 30;
  const shoulderY = 96;
  const sw = 70 * k * (drop ? 1.16 : 1);
  const cw = Math.max(78 * k, noSleeve ? 74 * k : 0);
  const S = P(CX + (noSleeve ? neckHalf + 24 : sw), shoulderY + 12 * (drop ? 1.25 : 1) - (noSleeve ? 12 : 0));
  const N = P(CX + neckHalf, shoulderY - 6);
  const armY = shoulderY + 62 * Math.sqrt(k) + (drop ? 14 : 0) + (noSleeve ? 34 : 0);
  const U = P(CX + cw, armY);

  const L = { cropped: 250, regular: 312, long: 368 }[t.length] * (1 + spec.adjust.length * 0.15);
  const hemY = Math.min(shoulderY - 6 + L, 505);
  const band = t.hem === "ribbed" ? 20 : t.hem === "elastic" ? 15 : 0;
  const bodyBottom = hemY - band;
  const hw = cw * (cat === "puffer" ? 1.0 : 0.99);
  const hb = band ? cw * (t.hem === "ribbed" && !outer ? 0.9 : 0.94) : hw;

  const neckDepthFront = {
    crew: 26, v_neck: 80, polo_collar: 20, shirt_collar: 20, mock_neck: 14, funnel: 10, stand_collar: 14, hood: 30,
  }[t.neckline] + (noSleeve ? 10 : 0);
  const nb = view === "front" ? N.y + neckDepthFront : N.y + 8;

  const shapes: ZoneShape[] = [];
  const details: string[] = [];
  const clipped: string[] = [];
  const sleeveQuilt: string[] = [];
  const anchors: Partial<Record<Placement, Anchor>> = {};
  const silhouette: string[] = [];

  // ---------------------------------------------------------------- Capuche (arrière-plan, vue de face)
  const hoodBack = new Path()
    .M(P(CX - neckHalf - 34, shoulderY + 10))
    .C(P(CX - neckHalf - 58, shoulderY - 56), P(CX - 66, 6), P(CX, 6))
    .C(P(CX + 66, 6), P(CX + neckHalf + 58, shoulderY - 56), P(CX + neckHalf + 34, shoulderY + 10))
    .Z()
    .toString();
  if (hasHood && view === "front") {
    shapes.push({ zone: "hood", d: hoodBack });
    silhouette.push(hoodBack);
  }

  // ---------------------------------------------------------------- Manches
  const sleeveBand = t.cuffs === "ribbed" || t.cuffs === "elastic" ? (t.cuffs === "ribbed" ? 20 : 15) : 0;
  const sleeve = noSleeve ? null : buildSleeve();

  function buildSleeve() {
    const angDeg = { short: 42, three_quarter: 30, long: 21 }[t.sleeve as "short" | "three_quarter" | "long"] + (k > 1.15 ? 4 : 0);
    const a = (angDeg * Math.PI) / 180;
    const d = P(Math.sin(a), Math.cos(a));
    const n = P(-Math.cos(a), Math.sin(a));
    let SL = { short: 80, three_quarter: 178, long: 252 }[t.sleeve as "short" | "three_quarter" | "long"];
    SL *= 1 + spec.adjust.sleeveLength * 0.15;
    if (drop) SL -= 14;
    if (spec.fit === "oversized") SL *= 1.04;
    const top = raglan ? P(CX + neckHalf + 8, shoulderY - 2) : S;
    const w0 = len(sub(U, S));
    const vol = t.sleeveVolume;
    const wc =
      t.sleeve === "short"
        ? w0 * (vol === "wide" ? 1.08 : vol === "slim" ? 0.82 : 0.92)
        : { slim: 30, regular: 37, wide: 50, puffed: 33 }[vol] * Math.sqrt(k);
    const O = add(S, mul(d, SL));
    const I = add(O, mul(n, wc));
    const O2 = sub(O, mul(d, sleeveBand));
    const I2 = sub(I, mul(d, sleeveBand));
    const puff = vol === "puffed" ? 16 : vol === "wide" ? 4 : 0;
    const path = new Path().M(top);
    if (raglan) path.L(S);
    if (puff) path.Q(add(add(S, mul(d, SL * 0.45)), mul(n, -puff)), O2);
    else path.L(O2);
    path.L(I2);
    if (puff) path.Q(add(add(U, mul(sub(I2, U), 0.5)), mul(n, puff * 0.5)), U);
    else path.L(U);
    if (raglan) path.Q(P(CX + neckHalf + 26, shoulderY + 34), top);
    else path.Q(P(S.x + (U.x - S.x) * 0.2 - 6, (S.y + U.y) / 2), S);
    path.Z();
    const gather = t.cuffs === "ribbed" ? 3 : 1;
    const bandD = sleeveBand
      ? poly(add(O2, mul(n, gather)), add(O, mul(n, gather)), sub(I, mul(n, gather)), sub(I2, mul(n, gather)))
      : null;
    return { d: path.toString(), bandD, d_: d, n, O, I, SL, wc, a: angDeg, top };
  }

  const mirrorPath = (d: string) =>
    d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${Math.round((2 * CX - Number(x)) * 10) / 10} ${y}`);

  // Côté image droit = gauche du porteur en vue de face.
  const rightZone: ZoneId = view === "front" ? "sleeve_left" : "sleeve_right";
  const leftZone: ZoneId = view === "front" ? "sleeve_right" : "sleeve_left";
  if (sleeve) {
    shapes.push({ zone: leftZone, d: mirrorPath(sleeve.d) });
    shapes.push({ zone: rightZone, d: sleeve.d });
    silhouette.push(sleeve.d, mirrorPath(sleeve.d));
  }

  // ---------------------------------------------------------------- Corps
  const body = new Path();
  const NL = mirror(N), SLp = mirror(S), UL = mirror(U);
  const sideCtrl = (side: 1 | -1) => P(CX + side * hw * (band ? 1.04 : 1), (armY + bodyBottom) / 2);
  if (raglan && !noSleeve) {
    const RN = P(CX + neckHalf + 8, shoulderY - 2);
    body.M(mirror(RN)).Q(P(CX - neckHalf - 26, shoulderY + 34), UL);
    body.Q(sideCtrl(-1), P(CX - hb, bodyBottom)).L(P(CX + hb, bodyBottom)).Q(sideCtrl(1), U);
    body.Q(P(CX + neckHalf + 26, shoulderY + 34), RN);
    body.L(N);
  } else {
    body.M(NL).L(SLp);
    if (noSleeve) body.C(P(SLp.x - 4, shoulderY + 50), P(UL.x + 24, armY - 6), UL);
    else body.Q(P(SLp.x - (U.x - S.x) * 0.2 + 6, (S.y + U.y) / 2), UL);
    body.Q(sideCtrl(-1), P(CX - hb, bodyBottom)).L(P(CX + hb, bodyBottom)).Q(sideCtrl(1), U);
    if (noSleeve) body.C(P(U.x - 24, armY - 6), P(S.x + 4, shoulderY + 50), S);
    else body.Q(P(S.x + (U.x - S.x) * 0.2 - 6, (S.y + U.y) / 2), S);
    body.L(N);
  }
  const vNeck = t.neckline === "v_neck" && view === "front";
  if (vNeck) body.L(P(CX, nb)).L(NL);
  else body.Q(P(CX + neckHalf * 0.95, nb), P(CX, nb)).Q(P(CX - neckHalf * 0.95, nb), NL);
  body.Z();
  const bodyD = body.toString();

  // Intérieur visible de l'encolure (dos) en vue de face
  if (view === "front" && !hasHood && !["mock_neck", "funnel", "stand_collar"].includes(t.neckline)) {
    const inside = new Path().M(NL).Q(P(CX, N.y + 10), N);
    if (vNeck) inside.L(P(CX, nb)).L(NL);
    else inside.Q(P(CX + neckHalf * 0.95, nb), P(CX, nb)).Q(P(CX - neckHalf * 0.95, nb), NL);
    details.push(`<path d="${inside.Z()}" fill="rgba(0,0,0,0.42)" />`);
  }

  shapes.push({ zone: "body", d: bodyD });
  silhouette.push(bodyD);
  if (t.yoke) shapes.push({ zone: "yoke", d: bodyD, clip: rect(0, 0, 400, shoulderY + 46) });
  if (t.sidePanels) {
    const x1 = CX - cw * 0.52, x2 = CX + cw * 0.52;
    shapes.push({ zone: "side_panels", d: bodyD, clip: `${rect(-40, armY - 4, x1 + 40, 600)} ${rect(x2, armY - 4, 300, 600)}` });
  }

  // ---------------------------------------------------------------- Bas (bord-côte / élastique)
  if (band) {
    const bandD = new Path()
      .M(P(CX - hb, bodyBottom)).L(P(CX + hb, bodyBottom))
      .L(P(CX + hb - 1, hemY)).Q(P(CX, hemY + 2), P(CX - hb + 1, hemY)).Z().toString();
    shapes.push({ zone: "hem_band", d: bandD });
    silhouette.push(bandD);
  }

  // ---------------------------------------------------------------- Poignets
  if (sleeve?.bandD) {
    shapes.push({ zone: "cuffs", d: sleeve.bandD });
    shapes.push({ zone: "cuffs", d: mirrorPath(sleeve.bandD) });
  }

  // ---------------------------------------------------------------- Col
  let collarTop = nb;
  if (!hasHood) {
    const c = collarShape();
    if (c) shapes.push({ zone: "collar", d: c });
  }
  function collarShape(): string | null {
    const ln = t.neckline;
    if (view === "back") {
      if (ln === "mock_neck" || ln === "funnel" || ln === "stand_collar") {
        const h = ln === "funnel" ? 34 : ln === "mock_neck" ? 24 : 22;
        return new Path().M(NL).L(P(NL.x - (ln === "funnel" ? 4 : -2), N.y - h)).Q(P(CX, N.y - h - 4), P(N.x + (ln === "funnel" ? 4 : -2), N.y - h)).L(N).Q(P(CX, N.y + 10), NL).Z().toString();
      }
      if (ln === "polo_collar" || ln === "shirt_collar") {
        return new Path().M(NL).L(P(NL.x - 6, N.y + 16)).Q(P(CX, N.y + 26), P(N.x + 6, N.y + 16)).L(N).Q(P(CX, N.y - 4), NL).Z().toString();
      }
      return new Path().M(NL).Q(P(CX, N.y + 10), N).L(P(N.x - 2, N.y + 9)).Q(P(CX, N.y + 19), P(NL.x + 2, N.y + 9)).Z().toString();
    }
    if (ln === "crew") {
      return new Path().M(NL).Q(P(CX - neckHalf * 0.95, nb), P(CX, nb)).Q(P(CX + neckHalf * 0.95, nb), N)
        .L(P(N.x - 1, N.y + 9)).Q(P(CX + neckHalf * 0.9, nb + 9), P(CX, nb + 9)).Q(P(CX - neckHalf * 0.9, nb + 9), P(NL.x + 1, N.y + 9)).Z().toString();
    }
    if (ln === "v_neck") {
      return poly(NL, P(CX, nb), N, P(N.x - 2, N.y + 9), P(CX, nb + 13), P(NL.x + 2, N.y + 9));
    }
    if (ln === "mock_neck" || ln === "funnel" || ln === "stand_collar") {
      const h = ln === "funnel" ? 38 : ln === "mock_neck" ? 26 : 24;
      const flare = ln === "funnel" ? 5 : -2;
      collarTop = N.y - h;
      return new Path().M(NL).L(P(NL.x - flare, N.y - h)).Q(P(CX, N.y - h + 6), P(N.x + flare, N.y - h)).L(N)
        .Q(P(CX + neckHalf * 0.95, nb), P(CX, nb)).Q(P(CX - neckHalf * 0.95, nb), NL).Z().toString();
    }
    // Col polo / chemise : pied de col + deux pointes
    const big = ln === "shirt_collar" ? 1.25 : 1;
    const stand = new Path().M(NL).Q(P(CX, N.y - 18), N).L(P(N.x - 3, N.y + 6)).Q(P(CX, N.y - 8), P(NL.x + 3, N.y + 6)).Z().toString();
    const flapR = new Path().M(P(CX + 2, nb + 2)).L(P(N.x - 2, N.y + 2)).Q(P(N.x + 14 * big, N.y + 8), P(N.x + 20 * big, shoulderY + 26 * big)).L(P(CX + 8, nb + 14 * big)).Z().toString();
    const flapL = new Path().M(P(CX - 2, nb + 2)).L(P(NL.x + 2, N.y + 2)).Q(P(NL.x - 14 * big, N.y + 8), P(NL.x - 20 * big, shoulderY + 26 * big)).L(P(CX - 8, nb + 14 * big)).Z().toString();
    return `${stand} ${flapL} ${flapR}`;
  }

  // ---------------------------------------------------------------- Capuche (vue de face : encadrement + doublure ; vue de dos : capuche couchée)
  if (hasHood) {
    if (view === "front") {
      const outerFrame = new Path()
        .M(P(CX - 24, nb + 6)).C(P(CX - neckHalf - 26, nb - 36), P(CX - 54, 14), P(CX, 14))
        .C(P(CX + 54, 14), P(CX + neckHalf + 26, nb - 36), P(CX + 24, nb + 6))
        .L(P(CX + 8, nb)).C(P(CX + neckHalf + 6, nb - 30), P(CX + 36, 30), P(CX, 30))
        .C(P(CX - 36, 30), P(CX - neckHalf - 6, nb - 30), P(CX - 8, nb)).Z().toString();
      const lining = new Path()
        .M(P(CX - 8, nb)).C(P(CX - neckHalf - 6, nb - 30), P(CX - 36, 30), P(CX, 30))
        .C(P(CX + 36, 30), P(CX + neckHalf + 6, nb - 30), P(CX + 8, nb)).Q(P(CX, nb + 6), P(CX - 8, nb)).Z().toString();
      shapes.push({ zone: "hood_lining", d: lining });
      shapes.push({ zone: "hood", d: outerFrame });
      details.push(strokeLine(line(P(CX - 24, nb + 6), P(CX + 8, nb))));
      if (t.closure === "none") {
        // Cordons de capuche
        for (const s of [-1, 1]) {
          const a = P(CX + s * 15, nb - 12), b = P(CX + s * 17, nb + 66);
          details.push(`<path d="${line(a, b)}" stroke="#e7e2d6" stroke-width="3.2" stroke-linecap="round"/>`);
          details.push(`<rect x="${b.x - 2.6}" y="${b.y - 2}" width="5.2" height="12" rx="1.5" fill="#8d8a84"/>`);
          details.push(`<circle cx="${a.x}" cy="${a.y}" r="3.4" fill="none" stroke="#b5b1a8" stroke-width="1.6"/>`);
        }
      }
    } else {
      const lying = new Path()
        .M(P(CX - neckHalf - 30, shoulderY + 4))
        .C(P(CX - neckHalf - 56, shoulderY - 56), P(CX - 66, 6), P(CX, 6))
        .C(P(CX + 66, 6), P(CX + neckHalf + 56, shoulderY - 56), P(CX + neckHalf + 30, shoulderY + 4))
        .Q(P(CX, shoulderY + 50), P(CX - neckHalf - 30, shoulderY + 4)).Z().toString();
      shapes.push({ zone: "hood", d: lying });
      silhouette.push(lying);
      details.push(strokeLine(line(P(CX, 7), P(CX, shoulderY + 26))));
    }
    if (t.hood === "detachable") {
      const y = view === "front" ? nb + 2 : shoulderY + 4;
      details.push(strokeLine(new Path().M(P(CX - neckHalf - 4, y - 8)).Q(P(CX, y + 10), P(CX + neckHalf + 4, y - 8)).toString(), { dash: "3 3" }));
      for (const s of [-1, 0, 1]) details.push(snap(P(CX + s * (neckHalf - 2), y - (s === 0 ? -1 : 6))));
    }
  }

  // ---------------------------------------------------------------- Patte / fermetures
  if (view === "front") {
    const zipColor = "#17171a";
    if (t.closure === "full_zip" || t.closure === "half_zip") {
      const end = t.closure === "full_zip" ? hemY : Math.min(nb + 130, bodyBottom - 20);
      details.push(zipper(P(CX, collarTop + 1), P(CX, end), zipColor));
    } else if (t.closure === "asymmetric_zip") {
      details.push(zipper(P(CX - neckHalf * 0.7, collarTop + 4), P(CX + cw * 0.34, hemY), zipColor));
    } else if (t.closure === "buttons" || t.closure === "snaps" || t.neckline === "polo_collar") {
      const end = t.neckline === "polo_collar" && t.closure !== "snaps" ? nb + 78 : hemY;
      shapes.push({ zone: "placket", d: rect(CX - 10, nb, 20, end - nb) });
      const n = Math.max(2, Math.floor((end - nb - 10) / 48));
      for (let i = 0; i < n; i++) {
        const p = P(CX, nb + 16 + i * ((end - nb - 28) / Math.max(1, n - 1)));
        details.push(t.closure === "snaps" ? snap(p) : button(p));
      }
    }
  }

  if (t.hem === "drawcord") {
    const y = bodyBottom - 13;
    details.push(strokeLine(line(P(CX - hw + 3, y), P(CX + hw - 3, y)), { dash: "4 3" }));
    for (const s of [-1, 1]) {
      const a = P(CX + s * (hw - 10), y + 6);
      details.push(`<path d="${line(a, P(a.x + s * 6, a.y + 34))}" stroke="#d9d4c7" stroke-width="2.6" stroke-linecap="round"/>`);
      details.push(`<rect x="${a.x + s * 6 - 5}" y="${a.y + 30}" width="10" height="12" rx="3" fill="#2a2a2d" stroke="#888" stroke-width=".8"/>`);
    }
  }
  if (t.cuffs === "adjustable_tab" && sleeve && t.sleeve === "long") {
    for (const side of [1, -1] as const) {
      const base = add(sleeve.O, mul(sleeve.n, sleeve.wc * 0.5));
      const p0 = sub(base, mul(sleeve.d_, 14));
      const pp = side === 1 ? p0 : mirror(p0);
      details.push(`<g transform="rotate(${-side * sleeve.a} ${pp.x} ${pp.y})"><rect x="${pp.x - 13}" y="${pp.y - 5}" width="26" height="10" rx="3" fill="rgba(0,0,0,0.35)" stroke="rgba(12,12,14,.8)" stroke-width="1"/></g>`);
    }
  }

  // Matelassage (doudoune)
  if (t.quilting !== "none") {
    const step = cat === "puffer" ? 34 : 40;
    const lines: string[] = [];
    if (t.quilting === "horizontal" || t.quilting === "box") {
      for (let y = shoulderY + 30; y < bodyBottom; y += step) lines.push(line(P(0, y), P(400, y)));
    }
    if (t.quilting === "box") for (let x = CX - 3 * step; x <= CX + 3 * step; x += step) lines.push(line(P(x, 0), P(x, 520)));
    if (t.quilting === "diamond") {
      for (let c = -600; c < 900; c += step) {
        lines.push(line(P(c, 0), P(c + 520, 520)));
        lines.push(line(P(c + 520, 0), P(c, 520)));
      }
    }
    clipped.push(...lines);
    if (sleeve) {
      for (let s = 30; s < sleeve.SL - 10; s += step - 4) {
        const c = add(S, mul(sleeve.d_, s));
        const l1 = line(add(c, mul(sleeve.n, -40)), add(c, mul(sleeve.n, 90)));
        sleeveQuilt.push(l1);
      }
    }
  }

  // ---------------------------------------------------------------- Ancres
  const R = view === "front" ? 1 : -1; // côté gauche du porteur
  if (view === "front") {
    anchors.chest_left = { x: CX + R * cw * 0.45, y: shoulderY + 66, w: 42, h: 44 };
    anchors.chest_right = { x: CX - R * cw * 0.45, y: shoulderY + 66, w: 42, h: 44 };
    anchors.chest_center = { x: CX, y: Math.max(shoulderY + 70, nb + 34), w: cw * 0.95, h: 44 };
    anchors.center_front = { x: CX, y: (Math.max(nb, shoulderY + 20) + bodyBottom) / 2 - 8, w: cw * 1.3, h: Math.min(150, (bodyBottom - nb) * 0.55) };
    anchors.kangaroo = { x: CX, y: bodyBottom - 64, w: cw * 1.15, h: 80 };
    anchors.waist_left = { x: CX + R * cw * 0.56, y: bodyBottom - 56, w: 48, h: 56 };
    anchors.waist_right = { x: CX - R * cw * 0.56, y: bodyBottom - 56, w: 48, h: 56 };
    anchors.hem_left = { x: CX + R * cw * 0.62, y: bodyBottom - 16, w: 28, h: 14 };
    anchors.hem_right = { x: CX - R * cw * 0.62, y: bodyBottom - 16, w: 28, h: 14 };
    anchors.collar = { x: CX, y: nb - 8, w: 20, h: 10 };
  } else {
    anchors.back_center = { x: CX, y: shoulderY + 140, w: cw * 1.35, h: 160 };
    anchors.back_upper = { x: CX, y: shoulderY + (hasHood ? 66 : 36), w: cw * 1.1, h: 40 };
    anchors.back_lower = { x: CX, y: bodyBottom - 42, w: cw * 1.2, h: 50 };
    anchors.hood = { x: CX, y: 48, w: 70, h: 44 };
    anchors.hem_left = { x: CX - cw * 0.62, y: bodyBottom - 16, w: 28, h: 14 };
    anchors.hem_right = { x: CX + cw * 0.62, y: bodyBottom - 16, w: 28, h: 14 };
  }
  if (sleeve) {
    const mk = (frac: number, side: 1 | -1): Anchor => {
      const c = add(add(S, mul(sleeve.d_, sleeve.SL * frac)), mul(sleeve.n, sleeve.wc * 0.45 + (1 - frac) * 6));
      const p = side === 1 ? c : mirror(c);
      return { x: p.x, y: p.y, w: Math.max(22, sleeve.wc * 0.7), h: Math.min(70, sleeve.SL * 0.3), rot: -side * sleeve.a };
    };
    // Gauche du porteur : à droite de l'image en vue de face, à gauche en vue de dos.
    const leftSide: 1 | -1 = view === "front" ? 1 : -1;
    anchors.sleeve_left = mk(0.58, leftSide);
    anchors.sleeve_right = mk(0.58, (-leftSide) as 1 | -1);
    anchors.upper_arm_left = mk(t.sleeve === "short" ? 0.45 : 0.22, leftSide);
    anchors.upper_arm_right = mk(t.sleeve === "short" ? 0.45 : 0.22, (-leftSide) as 1 | -1);
  }

  return {
    shapes,
    details,
    anchors,
    silhouette,
    clippedDetails: [
      ...(clipped.length ? [{ zone: "body" as ZoneId, content: clipped.map((d) => strokeLine(d, { width: 0.9 })).join("") }] : []),
      ...(sleeveQuilt.length
        ? [
            { zone: rightZone, content: sleeveQuilt.map((d) => strokeLine(d, { width: 0.9 })).join("") },
            { zone: leftZone, content: sleeveQuilt.map((d) => strokeLine(mirrorPath(d), { width: 0.9 })).join("") },
          ]
        : []),
    ],
  };
}

export function zipper(a: Pt, b: Pt, color: string) {
  const d = line(a, b);
  const dir = norm(sub(b, a));
  const pull = add(a, mul(dir, 14));
  return `<path d="${d}" stroke="${color}" stroke-width="5" stroke-linecap="round"/><path d="${d}" stroke="rgba(255,255,255,0.35)" stroke-width="3" stroke-dasharray="1 2"/><rect x="${pull.x - 3}" y="${pull.y - 2}" width="6" height="15" rx="2" fill="#c9c6bf" stroke="#3a3a3d" stroke-width=".8" transform="rotate(${(Math.atan2(dir.x, dir.y) * -180) / Math.PI} ${pull.x} ${pull.y})"/>`;
}
export function button(p: Pt) {
  return `<circle cx="${p.x}" cy="${p.y}" r="4.2" fill="#e8e4da" stroke="rgba(12,12,14,.7)" stroke-width="1"/><circle cx="${p.x - 1.2}" cy="${p.y}" r=".7" fill="#555"/><circle cx="${p.x + 1.2}" cy="${p.y}" r=".7" fill="#555"/>`;
}
export function snap(p: Pt) {
  return `<circle cx="${p.x}" cy="${p.y}" r="4.6" fill="#b9b6ae" stroke="rgba(12,12,14,.7)" stroke-width="1"/><circle cx="${p.x}" cy="${p.y}" r="2" fill="none" stroke="#555" stroke-width=".8"/>`;
}

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { CATEGORY_IDS, type DesignSpec } from "../spec";
import { defaultSpec, normalizeSpec } from "../defaults";
import { renderSpecSvg } from "../renderer";

function variants(): { name: string; spec: DesignSpec }[] {
  const out: { name: string; spec: DesignSpec }[] = [];
  for (const c of CATEGORY_IDS) out.push({ name: c, spec: defaultSpec(c, "#2d3a4a") });
  const jacket = normalizeSpec({
    ...defaultSpec("jacket", "#1c1c1e"),
    fit: "oversized",
    top: { ...defaultSpec("jacket").top!, closure: "asymmetric_zip", hood: "detachable", sleeveVolume: "puffed", yoke: true, sidePanels: true },
    zones: [
      { zone: "body", color: "#1c1c1e", secondaryColor: null, material: "nylon-ripstop", texture: "ripstop", finish: "matte", print: "none" },
      { zone: "yoke", color: "#5a5d63", secondaryColor: null, material: "softshell", texture: "solid", finish: "coated", print: "none" },
      { zone: "side_panels", color: "#5a5d63", secondaryColor: null, material: "softshell", texture: "solid", finish: "matte", print: "none" },
    ],
    components: [
      { id: "r1", type: "reflective_tape", placement: "sleeve_left", view: "front", color: "#ccc", secondaryColor: null, size: "medium", pocketStyle: null, text: null, assetId: null },
      { id: "p1", type: "pocket", placement: "waist_left", view: "front", color: "#1c1c1e", secondaryColor: null, size: "medium", pocketStyle: "flap", text: null, assetId: null },
      { id: "l1", type: "logo_text", placement: "chest_left", view: "front", color: "#d6b98c", secondaryColor: null, size: "small", pocketStyle: null, text: "NOVA", assetId: null },
      { id: "g1", type: "print_graphic", placement: "back_center", view: "back", color: "#e8e4da", secondaryColor: "#c0392b", size: "large", pocketStyle: null, text: "ATELIER <NOVA>", assetId: null },
    ],
    stitching: { visible: true, color: "#d6b98c", style: "double" },
  });
  out.push({ name: "jacket-custom", spec: jacket });
  const hoodie = defaultSpec("hoodie", "#6b4f3a");
  hoodie.zones = hoodie.zones.map((z) => (z.zone === "body" ? { ...z, print: "camo", secondaryColor: "#3d3a2a" } : z));
  out.push({ name: "hoodie-camo", spec: normalizeSpec(hoodie) });
  const puffer = defaultSpec("puffer", "#0f1113");
  puffer.top = { ...puffer.top!, quilting: "diamond", neckline: "hood", hood: "attached" };
  puffer.zones = puffer.zones.map((z) => ({ ...z, finish: "gloss" }));
  out.push({ name: "puffer-gloss", spec: normalizeSpec(puffer) });
  const polo = defaultSpec("polo", "#e9e4da");
  polo.top = { ...polo.top!, sleeveConstruction: "raglan" };
  out.push({ name: "polo-raglan", spec: normalizeSpec(polo) });
  const cargo = defaultSpec("cargo", "#4b4a3a");
  cargo.bottom = { ...cargo.bottom!, legShape: "baggy", kneePanels: true, sideStripe: true, hem: "ribbed_cuff" };
  out.push({ name: "cargo-baggy", spec: normalizeSpec(cargo) });
  const shorts = defaultSpec("shorts", "#1f3b5a");
  shorts.zones = shorts.zones.map((z) => ({ ...z, print: "stripes", secondaryColor: "#e8e4da" }));
  out.push({ name: "shorts-stripes", spec: normalizeSpec(shorts) });
  const beanie = defaultSpec("beanie", "#b3412c");
  beanie.headwear = { ...beanie.headwear!, pompom: true, height: "slouchy" };
  out.push({ name: "beanie-pompom", spec: normalizeSpec(beanie) });
  const bala = defaultSpec("balaclava", "#222");
  bala.headwear = { ...bala.headwear!, faceOpening: "eyes" };
  out.push({ name: "balaclava-eyes", spec: normalizeSpec(bala) });
  const tank = defaultSpec("tank", "#f2efe7");
  out.push({ name: "tank-white", spec: tank });
  return out;
}

describe("renderer", () => {
  const all = variants();
  it("renders every category and variant in both views without invalid numbers", () => {
    for (const { name, spec } of all) {
      for (const view of ["front", "back"] as const) {
        const svg = renderSpecSvg(spec, view, { idPrefix: name, selected: { kind: "zone", id: spec.zones[0].zone } });
        expect(svg, `${name}/${view}`).toMatch(/^<svg /);
        expect(svg, `${name}/${view}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(svg).toContain(`data-zone="${spec.zones[0].zone}"`);
      }
    }
  });
  it("escapes user text", () => {
    const svg = renderSpecSvg(all.find((v) => v.name === "jacket-custom")!.spec, "back");
    expect(svg).toContain("ATELIER &lt;NOVA&gt;");
    expect(svg).not.toContain("<NOVA>");
  });
  it("draws each active zone as a selectable element", () => {
    for (const { spec } of all) {
      const svg = renderSpecSvg(spec, "front") + renderSpecSvg(spec, "back");
      for (const z of spec.zones) expect(svg, `${spec.category}:${z.zone}`).toContain(`data-zone="${z.zone}"`);
    }
  });
  it("writes a gallery when RENDER_OUT is set", () => {
    const out = process.env.RENDER_OUT;
    if (!out) return;
    const cells = all
      .map(({ name, spec }) => `<figure><div>${renderSpecSvg(spec, "front", { idPrefix: name + "f" })}</div><div>${renderSpecSvg(spec, "back", { idPrefix: name + "b" })}</div><figcaption>${name}</figcaption></figure>`)
      .join("");
    fs.writeFileSync(out, `<!doctype html><style>body{background:#e9e7e2;font:12px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px}figure{margin:0;background:#efede8;display:grid;grid-template-columns:1fr 1fr}figcaption{grid-column:span 2;text-align:center}svg{width:100%;height:auto}</style>${cells}`);
  });
});

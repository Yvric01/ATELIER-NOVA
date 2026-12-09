import { describe, expect, it } from "vitest";
import { CATEGORY_IDS } from "../spec";
import { defaultSpec, normalizeSpec } from "../defaults";
import { PARAM_FIELDS, describeComponent, describeSpec, describeZones } from "../describe";
import { buildRenderPrompt } from "@/lib/ai/render-prompt";
import { familyOf } from "../defaults";

describe("normalizeSpec — robustesse aux sorties IA", () => {
  it("répare une spec invalide sans planter", () => {
    const s = normalizeSpec({
      category: "hoodie",
      zones: [{ zone: "body", color: "rouge", material: "x".repeat(500), texture: "plastic", finish: "??", print: "zebra" }, { zone: "nope" }],
      components: [{ id: "a b<script>", type: "pocket", placement: "kangaroo", view: "front", color: "#fff" }, { type: "laser", placement: "moon" }],
      adjust: { length: 9, width: -9, sleeveLength: "a" },
    });
    expect(s.category).toBe("hoodie");
    const body = s.zones.find((z) => z.zone === "body")!;
    expect(body.color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(body.texture).toBe("solid");
    expect(body.material.length).toBeLessThanOrEqual(80);
    expect(s.components).toHaveLength(1);
    expect(s.components[0].id).toMatch(/^[a-zA-Z0-9_-]+$/);
    expect(s.components[0].pocketStyle).toBe("patch");
    expect(s.adjust).toEqual({ length: 1, width: -1, sleeveLength: 0 });
  });
  it("catégorie inconnue → gabarit par défaut", () => {
    expect(normalizeSpec({ category: "spaceship" }).category).toBe("tshirt");
    expect(normalizeSpec(null).category).toBe("tshirt");
  });
  it("changement de catégorie : paramètres de la nouvelle famille", () => {
    const s = normalizeSpec({ ...defaultSpec("hoodie"), category: "cargo", top: null });
    expect(s.top).toBeNull();
    expect(s.bottom).not.toBeNull();
  });
});

describe("descriptions", () => {
  it.each(CATEGORY_IDS)("%s : description et paramètres cohérents", (cat) => {
    const s = defaultSpec(cat);
    const d = describeSpec(s);
    expect(d[0]).toMatch(/^Coupe/);
    expect(d.join(" ")).not.toMatch(/undefined/);
    const params = s[familyOf(cat)] as Record<string, unknown>;
    for (const f of PARAM_FIELDS[familyOf(cat)]) {
      expect(params).toHaveProperty(f.key);
      if (f.kind === "enum") expect(f.options!.map((o) => o.id)).toContain(params[f.key]);
    }
    expect(describeZones(s).length).toBe(s.zones.length);
  });
  it("décrit un composant", () => {
    const s = defaultSpec("cargo");
    expect(describeComponent(s.components[0])).toMatch(/Poche cargo/);
  });
});

describe("consigne de rendu photo", () => {
  it("reprend la structure de la spec et interdit les ajouts", () => {
    const s = defaultSpec("hoodie", "#2f3a2e");
    const p = buildRenderPrompt(s, "front", "packshot", "fond béton");
    expect(p).toContain("#2f3a2e");
    expect(p).toContain("Do not add logos");
    expect(p).toContain("fond béton");
    expect(p).not.toMatch(/undefined|null/);
  });
});

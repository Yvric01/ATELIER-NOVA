import { describe, expect, it } from "vitest";
import { renderTechpackPdf, type PdfInput } from "../techpack-pdf";
import { defaultSpec } from "@/lib/design/defaults";

const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const many = (n: number, t: string) => Array.from({ length: n }, (_, i) => `${t} ${i + 1} — surpiqûre double aiguille, « à valider » avec l'atelier (±1 cm).`);

const input: PdfInput = {
  project: { name: "Strate", category: "hoodie", season: "Hiver", status: "concept" },
  conceptTitle: "Strate",
  versionLabel: "Version 1",
  spec: defaultSpec("hoodie"),
  front: png,
  back: png,
  tp: {
    productOverview: many(3, "Présentation").join(" "),
    styleNumber: "NV-26-HD-001",
    parts: many(12, "Pièce").map((d) => ({ part: "Devant", description: d, material: "Molleton", color: "Noir", status: "estimated" as const })),
    materials: many(5, "Matière").map((d) => ({ name: "Molleton", composition: "80/20", weight: "à définir", usage: d, supplierRef: "à définir", status: "to_confirm" as const })),
    colors: [{ name: "Noir", hex: "#111111", pantoneHint: "à définir", usage: "Corps" }],
    seams: many(10, "Couture").map((d) => ({ location: "Côtés", type: "Surjet", spec: d, status: "estimated" as const })),
    trims: many(5, "Article").map((d) => ({ item: "Cordon", description: d, quantity: "1", placement: "Capuche", status: "confirmed" as const })),
    measurements: {
      unit: "cm", baseSize: "M", sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"],
      points: many(14, "Point").map((d, i) => ({ code: String.fromCharCode(65 + i), name: "Tour", howToMeasure: d, values: Array(10).fill("54"), tolerance: "±1" })),
      note: "Valeurs estimées.",
    },
    constructionSteps: many(15, "Étape"),
    bom: many(8, "Composant").map((d) => ({ component: "Fil", description: d, quantity: "1", unit: "cône", status: "estimated" as const })),
    labeling: many(4, "Étiquette"),
    qualityChecks: many(6, "Contrôle"),
    toConfirmWithManufacturer: many(20, "Point"),
    disclaimers: many(2, "Avertissement"),
  },
};

describe("dossier technique PDF", () => {
  it("se génère en mise en page complète", async () => {
    expect((await renderTechpackPdf(input, false)).size).toBeGreaterThan(5000);
  }, 60000);
  it("se génère en mode simplifié (repli)", async () => {
    expect((await renderTechpackPdf(input, true)).size).toBeGreaterThan(5000);
  }, 60000);
});

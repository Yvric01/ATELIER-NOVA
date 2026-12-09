/** Schémas des sorties structurées demandées à Claude. */
import { z } from "zod";
import { DesignSpecSchema } from "@/lib/design/spec";

export const PaletteColorSchema = z.object({
  name: z.string(),
  hex: z.string().describe("#RRGGBB"),
  role: z.string().describe("Rôle : dominante, secondaire, accent, détail…"),
});

export const BriefAnalysisSchema = z.object({
  understanding: z.string().describe("Reformulation de l'intention créative en 2-4 phrases"),
  productType: z.string().describe("Catégorie produit la plus pertinente parmi les identifiants autorisés"),
  keywords: z.array(z.string()).describe("Mots-clés d'univers / style"),
  constraints: z.array(z.string()).describe("Contraintes techniques ou d'usage identifiées"),
  inconsistencies: z.array(
    z.object({
      issue: z.string(),
      explanation: z.string(),
      alternatives: z.array(z.string()),
    }),
  ).describe("Incohérences ou tensions du brief ; liste vide s'il n'y en a pas"),
  questions: z.array(
    z.object({
      question: z.string(),
      why: z.string().describe("Pourquoi cette information change la conception"),
      suggestions: z.array(z.string()).describe("2 à 4 réponses possibles"),
    }),
  ).describe("Questions complémentaires réellement nécessaires (0 à 4)"),
  improvements: z.array(z.string()).describe("Idées d'amélioration auxquelles le créateur n'a peut-être pas pensé"),
  inspirationNotes: z.string().describe("Lecture des images d'inspiration fournies, ou chaîne vide"),
  readyToGenerate: z.boolean().describe("true si le brief suffit pour proposer des concepts"),
});
export type BriefAnalysis = z.infer<typeof BriefAnalysisSchema>;

export const ConceptSchema = z.object({
  title: z.string(),
  tagline: z.string(),
  description: z.string().describe("Description du concept (3-5 phrases)"),
  rationale: z.string().describe("Explication des choix stylistiques et techniques"),
  palette: z.array(PaletteColorSchema),
  constructionDetails: z.array(z.string()).describe("Détails de construction notables"),
  materials: z.array(z.object({ zone: z.string(), material: z.string(), reason: z.string() })),
  sideViewNote: z.string().describe("Ce qu'une vue de profil montrerait (volume, longueur, capuche…), ou chaîne vide si non pertinent"),
  spec: DesignSpecSchema,
});
export type AIConcept = z.infer<typeof ConceptSchema>;

export const ConceptsOutputSchema = z.object({
  concepts: z.array(ConceptSchema).describe("3 ou 4 concepts réellement différents"),
});

export const VariantOutputSchema = z.object({
  concept: ConceptSchema,
  changes: z.array(z.string()).describe("Liste des modifications par rapport au concept d'origine"),
  preserved: z.array(z.string()).describe("Éléments d'identité conservés"),
});

export const StylistReplySchema = z.object({
  reply: z.string().describe("Réponse au créateur, en français, ton de styliste expérimenté (markdown léger autorisé)"),
  warnings: z.array(z.string()).describe("Points de vigilance / incohérences détectés ; liste vide sinon"),
  proposedSpec: DesignSpecSchema.nullable().describe("Spec modifiée si une modification concrète est proposée, sinon null"),
  changeSummary: z.string().describe("Résumé des changements de proposedSpec, ou chaîne vide"),
});
export type StylistReply = z.infer<typeof StylistReplySchema>;

export const MaterialRecommendationSchema = z.object({
  summary: z.string(),
  recommendations: z.array(
    z.object({
      zone: z.string().describe("Zone ou usage concerné"),
      materialSlug: z.string().describe("Slug de la bibliothèque, ou chaîne vide si matière hors bibliothèque"),
      materialName: z.string(),
      reason: z.string(),
      weightAdvice: z.string().describe("Conseil de grammage formulé comme une fourchette indicative à confirmer, ou « à définir avec le fournisseur »"),
      confidence: z.enum(["high", "medium", "low"]),
    }),
  ),
  avoid: z.array(z.object({ material: z.string(), reason: z.string() })),
  toConfirm: z.array(z.string()).describe("Points à valider avec un fournisseur"),
});

export const MaterialComparisonSchema = z.object({
  summary: z.string(),
  criteria: z.array(
    z.object({
      criterion: z.string(),
      values: z.array(z.object({ material: z.string(), assessment: z.string() })),
    }),
  ),
  verdict: z.string(),
  caveats: z.array(z.string()),
});

export const CollectionOutputSchema = z.object({
  name: z.string(),
  story: z.string().describe("Récit / concept de la collection"),
  palette: z.array(PaletteColorSchema),
  materials: z.array(z.object({ material: z.string(), role: z.string() })),
  designLanguage: z.array(z.string()).describe("Codes communs : coupes, détails signatures, finitions"),
  products: z.array(
    z.object({
      projectName: z.string(),
      category: z.string(),
      concept: ConceptSchema,
      coherenceNotes: z.string().describe("Comment ce produit reprend l'identité commune"),
    }),
  ),
});

const TechStatus = z.enum(["confirmed", "estimated", "to_confirm"]).describe(
  "confirmed = choisi explicitement par le créateur dans la spec ; estimated = recommandation de l'IA ; to_confirm = à valider avec le fabricant",
);

export const TechPackSchema = z.object({
  productOverview: z.string(),
  styleNumber: z.string().describe("Référence proposée, ex. NV-24-HD-001"),
  parts: z.array(z.object({ part: z.string(), description: z.string(), material: z.string(), color: z.string(), status: TechStatus })),
  materials: z.array(
    z.object({
      name: z.string(),
      composition: z.string(),
      weight: z.string().describe("Grammage souhaité ; fourchette indicative ou « à définir »"),
      usage: z.string(),
      supplierRef: z.string().describe("Référence fournisseur si connue, sinon « à définir »"),
      status: TechStatus,
    }),
  ),
  colors: z.array(z.object({ name: z.string(), hex: z.string(), pantoneHint: z.string().describe("Correspondance Pantone à valider sur nuancier physique, ou « à définir »"), usage: z.string() })),
  seams: z.array(z.object({ location: z.string(), type: z.string(), spec: z.string(), status: TechStatus })),
  trims: z.array(z.object({ item: z.string(), description: z.string(), quantity: z.string(), placement: z.string(), status: TechStatus })),
  measurements: z.object({
    unit: z.literal("cm"),
    baseSize: z.string(),
    sizes: z.array(z.string()),
    points: z.array(
      z.object({
        code: z.string().describe("Code POM, ex. A"),
        name: z.string().describe("Point de mesure, ex. Demi-tour de poitrine"),
        howToMeasure: z.string(),
        values: z.array(z.string()).describe("Une valeur par taille, dans l'ordre de sizes"),
        tolerance: z.string(),
      }),
    ),
    note: z.string(),
  }),
  constructionSteps: z.array(z.string()),
  bom: z.array(z.object({ component: z.string(), description: z.string(), quantity: z.string(), unit: z.string(), status: TechStatus })),
  labeling: z.array(z.string()).describe("Étiquetage et packaging à prévoir"),
  qualityChecks: z.array(z.string()),
  toConfirmWithManufacturer: z.array(z.string()),
  disclaimers: z.array(z.string()),
});
export type TechPack = z.infer<typeof TechPackSchema>;

export const CollectionReviewSchema = z.object({
  summary: z.string().describe("Appréciation globale de la cohérence"),
  strengths: z.array(z.string()),
  issues: z.array(z.object({ product: z.string(), issue: z.string(), suggestion: z.string() })).describe("Écarts à l'identité commune ; liste vide s'il n'y en a pas"),
  missingPieces: z.array(z.string()).describe("Pièces qui renforceraient la collection"),
});
export type CollectionReview = z.infer<typeof CollectionReviewSchema>;

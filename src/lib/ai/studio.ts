import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { callStructured } from "./anthropic";
import { STUDIO_SYSTEM, materialsContext, seasonDirective, specGuide } from "./prompts";
import {
  BriefAnalysisSchema, CollectionOutputSchema, CollectionReviewSchema, ConceptsOutputSchema, MaterialComparisonSchema,
  MaterialRecommendationSchema, StylistReplySchema, TechPackSchema, VariantOutputSchema,
  type BriefAnalysis,
} from "./schemas";
import { categoryLabel, PRODUCT_CATEGORIES, VARIANT_DIRECTIONS } from "@/lib/constants";
import type { DesignSpec } from "@/lib/design/spec";
import type { Concept, Material, Project } from "@/lib/types";

type Block = Anthropic.Beta.BetaContentBlockParam;

function ctx(materials: Material[]) {
  return `${specGuide()}\n\n${materialsContext(materials)}`;
}

function briefText(p: Project) {
  const b = p.brief ?? {};
  return [
    `PROJET : ${p.name}`,
    `Catégorie visée : ${categoryLabel(p.category)} (${p.category})`,
    seasonDirective(p.season),
    p.description ? `Description : ${p.description}` : "",
    b.text ? `BRIEF DU CRÉATEUR :\n${b.text}` : "",
    b.mustHave ? `À retrouver absolument : ${b.mustHave}` : "",
    b.mustAvoid ? `À éviter : ${b.mustAvoid}` : "",
    b.usage ? `Usage / contexte de port : ${b.usage}` : "",
    b.answers?.length ? `RÉPONSES AUX QUESTIONS DU STUDIO :\n${b.answers.map((a) => `- ${a.question} → ${a.answer}`).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function imagesBlocks(images: { block: Block; label: string }[]): Block[] {
  const out: Block[] = [];
  images.forEach((img, i) => {
    out.push({ type: "text", text: `Image ${i + 1} — ${img.label}` });
    out.push(img.block);
  });
  return out;
}

export async function analyzeBrief(project: Project, materials: Material[], images: { block: Block; label: string }[]) {
  return callStructured({
    system: STUDIO_SYSTEM,
    cachedContext: ctx(materials),
    effort: "medium",
    maxTokens: 8000,
    schema: BriefAnalysisSchema,
    content: [
      ...imagesBlocks(images),
      {
        type: "text",
        text: `${briefText(project)}

Analyse ce brief comme le ferait le studio avant de dessiner :
- comprends l'intention créative et l'usage ;
- identifie les contraintes et les incohérences éventuelles (explique la contrainte physique et propose des alternatives) ;
- pose seulement les questions dont la réponse changerait réellement la conception (0 à 4) ;
- propose des améliorations pertinentes auxquelles le créateur n'a pas forcément pensé ;
- si des images sont fournies, décris ce que tu en retiens (silhouette, matières, couleurs, détails).
productType doit être l'un de : ${PRODUCT_CATEGORIES.map((c) => c.id).join(", ")}.`,
      },
    ],
  });
}

export async function generateConcepts(
  project: Project,
  materials: Material[],
  images: { block: Block; label: string }[],
  opts: { count: number; analysis?: BriefAnalysis | null; logoAssetIds: string[] },
) {
  return callStructured({
    system: STUDIO_SYSTEM,
    cachedContext: ctx(materials),
    effort: "high",
    maxTokens: 32000,
    schema: ConceptsOutputSchema,
    content: [
      ...imagesBlocks(images),
      {
        type: "text",
        text: `${briefText(project)}
${opts.analysis ? `\nANALYSE PRÉALABLE DU STUDIO :\n${JSON.stringify({ understanding: opts.analysis.understanding, constraints: opts.analysis.constraints, improvements: opts.analysis.improvements, inconsistencies: opts.analysis.inconsistencies })}` : ""}
${opts.logoAssetIds.length ? `\nLogos importés disponibles (assetId utilisables pour un composant logo_image) : ${opts.logoAssetIds.join(", ")}` : ""}

Propose exactement ${opts.count} concepts RÉELLEMENT différents (silhouette, construction, traitement matière, palette ou parti pris), tous fidèles au brief et à ses éléments indispensables, aucun ne contenant les éléments à éviter.
Pour chaque concept : titre, accroche, description, justification des choix stylistiques ET techniques (adaptés à la saison et à l'usage), palette (3 à 6 couleurs nommées), détails de construction, matières recommandées par zone, note sur la vue de profil, et une DesignSpec complète et cohérente qui le représente fidèlement.`,
      },
    ],
  });
}

export async function generateVariant(
  project: Project,
  materials: Material[],
  concept: Concept,
  spec: DesignSpec,
  direction: string,
  custom: string | null,
) {
  const label = VARIANT_DIRECTIONS.find((d) => d.id === direction)?.label ?? direction;
  return callStructured({
    system: STUDIO_SYSTEM,
    cachedContext: ctx(materials),
    effort: "high",
    maxTokens: 16000,
    schema: VariantOutputSchema,
    content: [
      {
        type: "text",
        text: `${briefText(project)}

CONCEPT D'ORIGINE : « ${concept.title} » — ${concept.tagline ?? ""}
${concept.description ?? ""}
Palette : ${JSON.stringify(concept.palette)}
Spec actuelle : ${JSON.stringify(spec)}

Crée une VARIANTE : ${label}${custom ? ` — précision du créateur : ${custom}` : ""}.
Conserve l'identité du concept (ADN visuel, éléments signatures, éléments indispensables du brief) et ne change que ce qui sert la direction demandée. Liste les changements et ce qui est préservé. La spec doit rester de la même catégorie sauf demande explicite.`,
      },
    ],
  });
}

export async function stylistReply(
  project: Project,
  materials: Material[],
  spec: DesignSpec | null,
  conceptSummary: string | null,
  history: { role: "user" | "assistant"; content: string }[],
  message: string,
) {
  const msgs: Anthropic.Beta.BetaMessageParam[] = history.slice(-16).map((m) => ({ role: m.role, content: m.content }));
  // L'historique doit commencer par un message utilisateur
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  return callStructured({
    system: `${STUDIO_SYSTEM}

Tu es ici le STYLISTE CONSEIL du projet, en dialogue avec le créateur. Échange comme un styliste expérimenté : pose des questions quand c'est utile, argumente, signale les risques (thermique, humidité, respirabilité, confort, coupe, finitions, coût, fabrication). Si tu proposes une modification concrète du produit, fournis la spec complète modifiée dans proposedSpec (le créateur pourra l'appliquer en un clic) ; sinon proposedSpec = null.`,
    cachedContext: ctx(materials),
    effort: "medium",
    maxTokens: 16000,
    schema: StylistReplySchema,
    history: msgs,
    content: [
      {
        type: "text",
        text: `${briefText(project)}
${conceptSummary ? `\nCONCEPT EN COURS : ${conceptSummary}` : ""}
${spec ? `\nSPEC ACTUELLE : ${JSON.stringify(spec)}` : "\n(Aucun prototype sélectionné pour l'instant.)"}

MESSAGE DU CRÉATEUR : ${message}`,
      },
    ],
  });
}

export async function recommendMaterials(materials: Material[], input: { product: string; usage: string; season: string; constraints: string }) {
  return callStructured({
    system: STUDIO_SYSTEM,
    cachedContext: ctx(materials),
    effort: "medium",
    maxTokens: 8000,
    schema: MaterialRecommendationSchema,
    content: [
      {
        type: "text",
        text: `Recommande les matières pour ce produit, zone par zone, en privilégiant la bibliothèque du studio (materialSlug) et en signalant les matières hors bibliothèque.
Produit : ${input.product}
Usage : ${input.usage || "non précisé"}
${seasonDirective(input.season)}
Contraintes : ${input.constraints || "aucune précisée"}`,
      },
    ],
  });
}

export async function compareMaterials(all: Material[], selected: Material[], context: string) {
  return callStructured({
    system: STUDIO_SYSTEM,
    cachedContext: ctx(all),
    effort: "medium",
    maxTokens: 8000,
    schema: MaterialComparisonSchema,
    content: [
      {
        type: "text",
        text: `Compare ces matières pour l'usage indiqué, critère par critère (chaleur, respirabilité, résistance à l'eau, durabilité, toucher, entretien, poids, coût relatif, impact environnemental, adéquation au produit). Appuie-toi sur les fiches de la bibliothèque et des connaissances générales ; reste qualitatif quand une donnée chiffrée n'est pas connue.
Matières : ${selected.map((m) => `${m.slug} (${m.name})`).join(", ")}
Contexte d'usage : ${context || "usage général en prêt-à-porter"}`,
      },
    ],
  });
}

export async function generateCollection(
  materials: Material[],
  input: { name: string; brief: string; season: string; products: string[] },
) {
  return callStructured({
    system: STUDIO_SYSTEM,
    cachedContext: ctx(materials),
    effort: "high",
    maxTokens: 48000,
    schema: CollectionOutputSchema,
    content: [
      {
        type: "text",
        text: `Crée une COLLECTION cohérente.
Nom de travail : ${input.name || "à proposer"}
${seasonDirective(input.season)}
Brief : ${input.brief}
Produits demandés (un concept par produit, dans cet ordre) : ${input.products.map((p) => `${categoryLabel(p)} (${p})`).join(", ")}

Définis d'abord l'identité commune (récit, palette, matières, langage de design : coupes, détails signatures, finitions), puis un concept complet par produit avec sa DesignSpec. Chaque produit doit être désirable seul ET cohérent avec les autres (couleurs, matières, coupes, détails, finitions). category de chaque produit = l'identifiant demandé.`,
      },
    ],
  });
}

export async function generateTechpack(
  project: Project,
  materials: Material[],
  concept: Concept | null,
  spec: DesignSpec,
) {
  return callStructured({
    system: `${STUDIO_SYSTEM}

Tu prépares un DOSSIER TECHNIQUE destiné à ouvrir la discussion avec un atelier ou un fabricant. Statuts : "confirmed" uniquement pour ce que le créateur a explicitement choisi dans la spec (couleurs, matières choisies, présence de détails) ; "estimated" pour tes recommandations ; "to_confirm" pour tout ce qui doit être validé par le fabricant (grammages exacts, références fournisseur, tolérances, gradation). Le tableau de mesures est une BASE ESTIMÉE pour une taille de référence et une gradation indicative : indique-le dans measurements.note. Ajoute dans disclaimers que le document ne remplace pas un patron industriel ni un prototype physique.`,
    cachedContext: ctx(materials),
    effort: "high",
    maxTokens: 32000,
    schema: TechPackSchema,
    content: [
      {
        type: "text",
        text: `${briefText(project)}
${concept ? `\nCONCEPT : « ${concept.title} » — ${concept.description ?? ""}\nJustification : ${concept.rationale ?? ""}\nPalette : ${JSON.stringify(concept.palette)}` : ""}

SPEC VALIDÉE (source de vérité, choisie par le créateur) :
${JSON.stringify(spec)}

Rédige le dossier technique complet : présentation, pièces/parties, matières (composition, grammage souhaité, usage), couleurs, coutures, fermetures et fournitures, tableau de mesures (tailles XS à XL pour un vêtement ; dimensions principales pour un accessoire), étapes de montage, nomenclature (BOM), étiquetage, contrôles qualité, et liste des informations à confirmer avec le fabricant.`,
      },
    ],
  });
}

export async function reviewCollection(
  materials: Material[],
  collection: { name: string; season: string; brief: string | null; identity: unknown },
  products: { name: string; category: string; spec: DesignSpec | null; description: string | null }[],
) {
  return callStructured({
    system: STUDIO_SYSTEM,
    cachedContext: ctx(materials),
    effort: "medium",
    maxTokens: 8000,
    schema: CollectionReviewSchema,
    content: [
      {
        type: "text",
        text: `Évalue la COHÉRENCE de cette collection (couleurs, matières, coupes, identité visuelle, détails, finitions) et la pertinence pour la saison.
Collection : ${collection.name}
${seasonDirective(collection.season)}
Brief : ${collection.brief ?? "—"}
Identité déclarée : ${JSON.stringify(collection.identity)}

Produits :
${products.map((p) => `- ${p.name} (${categoryLabel(p.category)}) : ${p.description ?? ""}\n  Spec : ${p.spec ? JSON.stringify(p.spec) : "aucun prototype"}`).join("\n")}`,
      },
    ],
  });
}

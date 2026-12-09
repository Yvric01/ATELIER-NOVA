import type { DesignSpec } from "@/lib/design/spec";
import { COMPONENT_LABELS, PLACEMENT_LABELS, POCKET_STYLE_LABELS, PRINT_LABELS, TEXTURE_LABELS, FINISH_LABELS, ZONE_LABELS } from "@/lib/design/spec";
import { describeSpec } from "@/lib/design/describe";
import { categoryLabel } from "@/lib/constants";

const STYLE_TEXT: Record<string, string> = {
  packshot: "Professional e-commerce studio packshot, product laid flat or on an invisible form, soft diffused light, seamless light warm-grey background, high detail of fabric texture.",
  ghost: "Ghost-mannequin (invisible mannequin) product photograph, garment shown with natural 3D volume, seamless light background, soft studio lighting.",
  worn: "Fashion lookbook photograph of the product worn by a model, face cropped out or turned away (no identifiable person), neutral studio background, editorial lighting.",
  lifestyle: "Editorial lifestyle photograph of the product in a fitting urban setting, natural light, the product clearly the hero of the image.",
};

/**
 * Construit une consigne déterministe à partir de la spec : le modèle d'image
 * reçoit en plus le dessin à plat comme référence de structure.
 */
export function buildRenderPrompt(spec: DesignSpec, view: "front" | "back", style: string, notes: string | null) {
  const zones = spec.zones
    .map((z) => `${ZONE_LABELS[z.zone]}: color ${z.color}${z.material ? `, ${z.material}` : ""}, ${TEXTURE_LABELS[z.texture]} texture, ${FINISH_LABELS[z.finish]} finish${z.print !== "none" ? `, ${PRINT_LABELS[z.print]} pattern with ${z.secondaryColor}` : ""}`)
    .join("; ");
  const comps = spec.components
    .filter((c) => c.view === view)
    .map((c) => `${COMPONENT_LABELS[c.type]}${c.pocketStyle ? ` (${POCKET_STYLE_LABELS[c.pocketStyle]})` : ""} at ${PLACEMENT_LABELS[c.placement]}, color ${c.color}${c.text ? `, text "${c.text}"` : ""}`)
    .join("; ");
  return [
    `Create a photorealistic product image of this ${categoryLabel(spec.category)} (${spec.category}), ${view === "front" ? "front" : "back"} view.`,
    "The attached image is a technical flat drawing: follow its silhouette, proportions, panel lines, colors and details faithfully. Do not add logos, text or details that are not in the drawing.",
    `Construction (French labels): ${describeSpec(spec).join(", ")}.`,
    `Panels: ${zones}.`,
    comps ? `Details on this view: ${comps}.` : "",
    spec.stitching.visible ? `Visible ${spec.stitching.style} topstitching in ${spec.stitching.color}.` : "",
    STYLE_TEXT[style] ?? STYLE_TEXT.packshot,
    notes ? `Additional direction from the designer: ${notes}` : "",
    "No watermark, no brand names other than the text specified.",
  ].filter(Boolean).join("\n");
}

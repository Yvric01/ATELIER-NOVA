import { describe, expect, it } from "vitest";
import { z } from "zod";
import { toGeminiSchema } from "../gemini-text";
import { ConceptsOutputSchema, StylistReplySchema } from "../schemas";

function walk(node: unknown, visit: (o: Record<string, unknown>) => void) {
  if (Array.isArray(node)) node.forEach((n) => walk(n, visit));
  else if (node && typeof node === "object") {
    visit(node as Record<string, unknown>);
    Object.values(node).forEach((v) => walk(v, visit));
  }
}

describe("toGeminiSchema", () => {
  it("retire $schema, convertit const et les types multiples", () => {
    const out = toGeminiSchema(z.toJSONSchema(z.object({ a: z.string().nullable(), k: z.literal("x") }))) as Record<string, unknown>;
    expect(out.$schema).toBeUndefined();
    const props = out.properties as Record<string, Record<string, unknown>>;
    expect(props.a.anyOf).toEqual([{ type: "string" }, { type: "null" }]);
    expect(props.k.enum).toEqual(["x"]);
  });

  it("ne laisse aucun type tableau ni const dans les schémas du studio", () => {
    for (const schema of [ConceptsOutputSchema, StylistReplySchema]) {
      walk(toGeminiSchema(z.toJSONSchema(schema)), (o) => {
        expect(Array.isArray(o.type)).toBe(false);
        expect("const" in o).toBe(false);
        expect("$schema" in o).toBe(false);
      });
    }
  });
});

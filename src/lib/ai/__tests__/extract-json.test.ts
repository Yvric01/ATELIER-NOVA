import { describe, expect, it } from "vitest";
import { extractJson } from "../anthropic";

describe("extractJson", () => {
  it("lit un JSON brut", () => expect(extractJson('{"a":1}')).toEqual({ a: 1 }));
  it("lit un bloc ```json entouré de texte", () => expect(extractJson('Voici :\n```json\n{"a":[1,2]}\n```\nFin')).toEqual({ a: [1, 2] }));
  it("ignore le texte autour de l'objet", () => expect(extractJson('Réponse : {"b":"x"} merci')).toEqual({ b: "x" }));
  it("échoue sans JSON", () => expect(() => extractJson("rien")).toThrow());
});

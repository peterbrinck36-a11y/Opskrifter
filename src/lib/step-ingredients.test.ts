import { describe, expect, it } from "vitest";

import { findIngredientMentions } from "./step-ingredients";

describe("ingredient mentions in steps", () => {
  it("finds multiple ingredients", () => {
    const mentions = findIngredientMentions("Whisk in the flour and sugar.", [
      { item: "all-purpose flour" },
      { item: "granulated sugar" },
    ]);
    expect(mentions.map((mention) => mention.text)).toEqual(["flour", "sugar"]);
  });

  it("matches stripped descriptors", () => {
    const mentions = findIngredientMentions(
      "Add the chicken thighs and cook through.",
      [{ item: "boneless, skinless chicken thighs" }],
    );
    expect(mentions).toHaveLength(1);
    expect(mentions[0].text).toBe("chicken thighs");
  });

  it("prefers the longest overlapping alias", () => {
    const mentions = findIngredientMentions("Pour in the chicken broth.", [
      { item: "chicken" },
      { item: "chicken broth" },
    ]);
    expect(mentions).toHaveLength(1);
    expect(mentions[0].ingredientIndex).toBe(1);
    expect(mentions[0].text).toBe("chicken broth");
  });

  it("handles singular and plural forms", () => {
    const mentions = findIngredientMentions("Add the egg, then fold in the eggs.", [
      { item: "eggs" },
    ]);
    expect(mentions).toHaveLength(2);
  });

  it("does not match inside another word", () => {
    const mentions = findIngredientMentions("Melt the salted butter.", [
      { item: "salt" },
    ]);
    expect(mentions).toEqual([]);
  });

  it("matches multi-word aliases", () => {
    const mentions = findIngredientMentions("Drizzle with extra-virgin olive oil.", [
      { item: "extra-virgin olive oil" },
    ]);
    expect(mentions).toHaveLength(1);
    expect(mentions[0].text).toBe("olive oil");
  });
});

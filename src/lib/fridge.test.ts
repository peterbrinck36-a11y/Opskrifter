import { describe, expect, it } from "vitest";

import {
  attachFridgeCatalog,
  filterFridgeResult,
  type FridgeCatalogEntry,
} from "./fridge";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";

const catalog: FridgeCatalogEntry[] = [
  {
    id: ID_A,
    title: "Tuscan chicken",
    servings: 4,
    servingLabel: "servings",
    tags: ["Italian"],
    ingredients: ["chicken thighs", "cream", "spinach"],
  },
  {
    id: ID_B,
    title: "Shakshuka",
    servings: 4,
    servingLabel: "servings",
    tags: ["Middle Eastern"],
    ingredients: ["eggs", "chickpeas", "tomatoes"],
  },
];

describe("filterFridgeResult", () => {
  it("drops unknown and duplicate recipe ids and clamps scores", () => {
    const result = filterFridgeResult(
      {
        summary: "  Two good options.  ",
        results: [
          {
            recipeId: ID_A,
            score: 130,
            matchedIngredients: ["chicken thighs", " cream ", "Chicken Thighs"],
            missingIngredients: ["cream", "spinach", "lemon"],
            reason: "Uses most of what you have.",
          },
          {
            recipeId: "33333333-3333-4333-8333-333333333333",
            score: 90,
            matchedIngredients: ["eggs"],
            missingIngredients: [],
            reason: null,
          },
          {
            recipeId: ID_A,
            score: 50,
            matchedIngredients: [],
            missingIngredients: [],
            reason: null,
          },
        ],
      },
      catalog,
    );

    expect(result.summary).toBe("Two good options.");
    expect(result.results).toHaveLength(1);
    expect(result.results[0].score).toBe(100);
    expect(result.results[0].matchedIngredients).toEqual([
      "chicken thighs",
      "cream",
    ]);
    expect(result.results[0].missingIngredients).toEqual(["spinach", "lemon"]);
  });

  it("limits results and removes overlap between matched and missing", () => {
    const results = Array.from({ length: 12 }, (_, index) => ({
      recipeId: index % 2 === 0 ? ID_A : ID_B,
      score: 50,
      matchedIngredients: ["eggs"],
      missingIngredients: ["Eggs", "tomatoes"],
      reason: null,
    }));
    const filtered = filterFridgeResult({ summary: null, results }, catalog);

    expect(filtered.results).toHaveLength(2);
    expect(filtered.results[0].missingIngredients).toEqual(["tomatoes"]);
  });
});

describe("attachFridgeCatalog", () => {
  it("adds server-owned titles and servings", () => {
    const response = attachFridgeCatalog(
      {
        summary: null,
        results: [
          {
            recipeId: ID_A,
            score: 80,
            matchedIngredients: ["chicken thighs"],
            missingIngredients: ["cream"],
            reason: null,
          },
        ],
      },
      catalog,
    );

    expect(response.results[0].title).toBe("Tuscan chicken");
    expect(response.results[0].servings).toBe(4);
  });
});

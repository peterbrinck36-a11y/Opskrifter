import { describe, expect, it } from "vitest";

import { RecipeInputSchema } from "@/lib/schemas/recipe";

import { mergeEnrichment, needsEnrichment } from "./enrich";

function draft(overrides: Record<string, unknown> = {}) {
  return RecipeInputSchema.parse({
    title: "Test soup",
    servings: 4,
    ingredients: [
      { amountNumeric: 2, unit: "spsk", item: "olive oil" },
      { amountNumeric: 400, unit: "g", item: "tomatoes" },
    ],
    steps: [{ instruction: "Simmer for 20 minutes." }],
    tags: [{ name: "Soup", category: "meal" }],
    ...overrides,
  });
}

describe("mergeEnrichment", () => {
  it("keeps source nutrition and merges tags without duplicates", () => {
    const base = draft({
      cuisine: "Italian",
      calories: 420,
      nutritionSource: "manual",
    });
    const merged = mergeEnrichment(base, {
      tags: [
        { name: "soup", category: "meal" },
        { name: "vegetarian", category: "diet" },
        { name: "dinner", category: "meal" },
        { name: "Italian", category: "cuisine" },
      ],
      cuisine: "Mediterranean",
      mealType: "Dinner",
      difficulty: "easy",
      prepMinutes: 10,
      cookMinutes: 25,
      totalMinutes: null,
      calories: 700,
      proteinG: 12,
      carbsG: 30,
      fatG: 20,
    });

    expect(merged.calories).toBe(420);
    expect(merged.proteinG).toBeNull();
    expect(merged.nutritionSource).toBe("manual");
    expect(merged.cuisine).toBe("Italian");
    expect(merged.mealType).toBe("Dinner");
    expect(merged.difficulty).toBe("easy");
    expect(merged.prepMinutes).toBe(10);
    expect(merged.cookMinutes).toBe(25);
    expect(merged.totalMinutes).toBe(35);
    expect((merged.tags ?? []).map((tag) => tag.name.toLowerCase())).toEqual(
      expect.arrayContaining(["soup", "vegetarian", "dinner", "italian"]),
    );
    expect(
      (merged.tags ?? []).filter((tag) => tag.name.toLowerCase() === "soup"),
    ).toHaveLength(1);
  });

  it("uses AI nutrition only when the source had none", () => {
    const merged = mergeEnrichment(draft(), {
      tags: [{ name: "vegetarian", category: "diet" }],
      cuisine: null,
      mealType: "Dinner",
      difficulty: null,
      prepMinutes: null,
      cookMinutes: null,
      totalMinutes: null,
      calories: 310,
      proteinG: 9,
      carbsG: 41,
      fatG: 10,
    });

    expect(merged.calories).toBe(310);
    expect(merged.proteinG).toBe(9);
    expect(merged.nutritionSource).toBe("ai");
  });

  it("detects imports that still need enrichment", () => {
    expect(needsEnrichment(draft())).toBe(true);
    expect(
      needsEnrichment(
        draft({
          cuisine: "Italian",
          mealType: "Dinner",
          calories: 420,
          tags: [
            { name: "Italian", category: "cuisine" },
            { name: "Dinner", category: "meal" },
            { name: "Vegetarian", category: "diet" },
          ],
        }),
      ),
    ).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { draftToFormInitial, emptyFormInitial } from "./recipe-form";
import type { RecipeDraft } from "./schemas/recipe";

describe("draftToFormInitial", () => {
  it("maps a normalized draft into editable form strings with Danish decimals", () => {
    const draft: RecipeDraft = {
      title: "Test soup",
      description: "Good soup.",
      sourceType: "url",
      sourceUrl: "https://example.com/soup",
      sourceName: "Example",
      videoUrl: null,
      servings: 4,
      servingLabel: "servings",
      prepMinutes: 10,
      cookMinutes: 25,
      totalMinutes: 35,
      cuisine: "Italian",
      mealType: "Dinner",
      difficulty: null,
      notes: null,
      rating: null,
      calories: 310,
      proteinG: 12.5,
      carbsG: null,
      fatG: null,
      nutritionSource: "ai",
      parentRecipeId: null,
      tags: [{ name: "Dinner", category: "meal" }],
      ingredients: [
        {
          amountNumeric: 2.5,
          amountMax: null,
          unit: "dl",
          item: "cream",
          prepNote: null,
          groupName: null,
          rawText: null,
          optional: false,
          amountEstimated: true,
        },
      ],
      steps: [{ instruction: "Simmer.", groupName: null, timerSeconds: null }],
    };

    const initial = draftToFormInitial(draft);
    expect(initial.title).toBe("Test soup");
    expect(initial.servings).toBe("4");
    expect(initial.proteinG).toBe("12,5");
    expect(initial.ingredients[0]).toMatchObject({
      amount: "2,5",
      unit: "dl",
      item: "cream",
      amountEstimated: true,
    });
    expect(initial.tags[0]).toMatchObject({ name: "Dinner", category: "meal" });
    expect(initial.steps[0].instruction).toBe("Simmer.");
  });

  it("provides a usable empty form", () => {
    const initial = emptyFormInitial();
    expect(initial.ingredients).toHaveLength(1);
    expect(initial.steps).toHaveLength(1);
    expect(initial.sourceType).toBe("manual");
  });
});

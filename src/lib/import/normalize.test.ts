import { describe, expect, it } from "vitest";

import {
  ingredientFromLine,
  normalizeDraft,
  parseIngredientLine,
  parseMinutes,
  parseYield,
} from "./normalize";

describe("parseIngredientLine", () => {
  it("parses amounts, ranges and prep notes", () => {
    const parsed = parseIngredientLine("1-2 tbsp olive oil, divided");
    expect(parsed.amountNumeric).toBe(1);
    expect(parsed.amountMax).toBe(2);
    expect(parsed.unit).toBe("tbsp");
    expect(parsed.item).toBe("olive oil");
    expect(parsed.prepNote).toBe("divided");
  });

  it("handles mixed fractions and Danish units", () => {
    const parsed = parseIngredientLine("2½ dl fløde");
    expect(parsed.amountNumeric).toBe(2.5);
    expect(parsed.unit).toBe("dl");
    expect(parsed.item).toBe("fløde");
  });

  it("recognises to-taste ingredients without an amount", () => {
    const parsed = parseIngredientLine("Salt and pepper to taste");
    expect(parsed.amountNumeric).toBeNull();
    expect(parsed.unit).toBe("to_taste");
    expect(parsed.item.toLowerCase()).toContain("salt");
  });

  it("converts US volume to Danish weight for known dry staples", () => {
    const ingredient = ingredientFromLine("2 cups all-purpose flour");
    expect(ingredient.amountNumeric).toBe(240);
    expect(ingredient.unit).toBe("g");
  });

  it("converts pounds to grams", () => {
    const ingredient = ingredientFromLine("1 lb chicken thighs");
    expect(ingredient.unit).toBe("g");
    expect(ingredient.amountNumeric).toBeCloseTo(453.592, 2);
  });
});

describe("parseMinutes and parseYield", () => {
  it("parses ISO and natural durations", () => {
    expect(parseMinutes("PT1H30M")).toBe(90);
    expect(parseMinutes("25 minutes")).toBe(25);
    expect(parseMinutes("1 hour 15 min")).toBe(75);
    expect(parseMinutes(null)).toBeNull();
  });

  it("parses servings and keeps a descriptive label", () => {
    expect(parseYield("4 servings")).toEqual({ servings: 4, servingLabel: "servings" });
    expect(parseYield("Makes 24 cookies")).toEqual({
      servings: 24,
      servingLabel: "cookies",
    });
  });
});

describe("normalizeDraft", () => {
  it("coerces AI-style strings, string steps and tags into the strict contract", () => {
    const draft = normalizeDraft(
      {
        title: "Weeknight pasta",
        description: "Fast and creamy.",
        servings: "4 servings",
        prepTime: "PT15M",
        cookTime: "PT20M",
        ingredients: ["2 cups all-purpose flour", "1 lb chicken thighs", "Salt to taste"],
        steps: ["Boil the pasta for 10 minutes."],
        tags: ["Dinner", "vegetarian"],
        cuisine: "Italian",
        calories: "520 kcal",
        proteinG: "42 g",
      },
      { sourceType: "url", sourceUrl: "https://example.com/pasta" },
    );

    expect(draft.title).toBe("Weeknight pasta");
    expect(draft.servings).toBe(4);
    expect(draft.prepMinutes).toBe(15);
    expect(draft.cookMinutes).toBe(20);
    expect(draft.totalMinutes).toBeNull();
    expect(draft.ingredients).toHaveLength(3);
    expect(draft.ingredients[0]).toMatchObject({ amountNumeric: 240, unit: "g" });
    expect(draft.steps[0].instruction).toContain("Boil the pasta");
    expect((draft.tags ?? []).map((tag) => tag.name.toLowerCase())).toContain("dinner");
    expect(draft.calories).toBe(520);
    expect(draft.proteinG).toBe(42);
    expect(draft.nutritionSource).toBe("ai");
    expect(draft.sourceType).toBe("url");
    expect(draft.sourceUrl).toBe("https://example.com/pasta");
  });

  it("keeps an AI estimate flag only on amounts that exist", () => {
    const draft = normalizeDraft({
      title: "Banana bread",
      ingredients: [
        { item: "smør", amountNumeric: "100", unit: "g", amountEstimated: true },
        { item: "salt", amountNumeric: null, amountEstimated: true },
        "1 egg",
      ],
      steps: ["Bake."],
    });
    expect(draft.ingredients[0].amountEstimated).toBe(true);
    expect(draft.ingredients[1].amountEstimated).toBe(false);
    expect(draft.ingredients[2].amountEstimated).toBe(false);
  });

  it("normalizes oven temperatures to Danish °C", () => {
    const draft = normalizeDraft({
      title: "Cake",
      ingredients: ["1 egg"],
      steps: ["Heat oven to 350F and bake 25 minutes.", "Cool at 180C."],
    });
    expect(draft.steps[0].instruction).toBe(
      "Heat oven to 175 °C and bake 25 minutes.",
    );
    expect(draft.steps[1].instruction).toBe("Cool at 180 °C.");
  });

  it("normalizes US unit words inside steps", () => {
    const draft = normalizeDraft({
      title: "Test bake",
      ingredients: ["1 egg"],
      steps: [
        "Whisk ¼ tsp salt into 2 cups flour, then add 8 oz butter and 1 lb chicken.",
        "Scoop 10 large tbsps of batter and rest for 1 hour.",
      ],
    });
    expect(draft.steps[0].instruction).toContain("¼ tsk salt");
    expect(draft.steps[0].instruction).toContain("4,8 dl flour");
    expect(draft.steps[0].instruction).toContain("225 g butter");
    expect(draft.steps[0].instruction).toContain("455 g chicken");
    expect(draft.steps[1].instruction).toContain("10 large spsk");
  });

  it("splits comma-combined tags and keeps only controlled values", () => {
    const draft = normalizeDraft({
      title: "Tag test",
      ingredients: ["1 egg"],
      steps: ["Cook."],
      tags: ["Dessert, Snack, Afternoon tea"],
    });
    expect((draft.tags ?? []).map((tag) => tag.name)).toEqual([
      "Dessert",
      "Snack",
    ]);
  });

  it("drops arbitrary ingredient, difficulty and mood tags", () => {
    const draft = normalizeDraft({
      title: "Tag cleanup",
      ingredients: ["1 egg"],
      steps: ["Cook."],
      tags: ["chicken", "easy", "creamy", "autumn", "vegetarian"],
    });
    expect(draft.tags).toEqual([
      { name: "Vegetarian", category: "diet" },
    ]);
  });

  it("rejects drafts without ingredients or steps", () => {
    expect(() => normalizeDraft({ title: "Empty", ingredients: [], steps: ["Mix"] })).toThrow(
      /ingredients/i,
    );
    expect(() =>
      normalizeDraft({ title: "Empty", ingredients: ["1 egg"], steps: [] }),
    ).toThrow(/steps/i);
  });
});

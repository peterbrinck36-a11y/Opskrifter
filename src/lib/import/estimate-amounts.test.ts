import { describe, expect, it } from "vitest";

import type { RecipeDraft } from "@/lib/schemas/recipe";

import { applyAmountEstimates, missingAmountIndexes } from "./estimate-amounts";

function draft(ingredients: RecipeDraft["ingredients"]): RecipeDraft {
  return {
    title: "Banana bread",
    servings: 1,
    servingLabel: "servings",
    ingredients,
    steps: [{ instruction: "Mix and bake.", groupName: null, timerSeconds: null }],
  } as RecipeDraft;
}

function ingredient(
  item: string,
  overrides: Partial<RecipeDraft["ingredients"][number]> = {},
): RecipeDraft["ingredients"][number] {
  return {
    amountNumeric: null,
    amountMax: null,
    unit: null,
    item,
    prepNote: null,
    groupName: null,
    rawText: null,
    optional: false,
    amountEstimated: false,
    ...overrides,
  };
}

describe("missingAmountIndexes", () => {
  it("only reports ingredients without an amount", () => {
    const source = draft([
      ingredient("modne bananer", { amountNumeric: 6, unit: "each" }),
      ingredient("smør"),
      ingredient("salt", { unit: "to_taste" }),
      ingredient("mel"),
    ]);
    expect(missingAmountIndexes(source)).toEqual([1, 3]);
  });
});

describe("applyAmountEstimates", () => {
  it("fills only the gaps and marks every filled amount as estimated", () => {
    const source = draft([
      ingredient("modne bananer", { amountNumeric: 6, unit: "each" }),
      ingredient("smør"),
      ingredient("sukker"),
    ]);

    const result = applyAmountEstimates(source, [
      { index: 1, amountNumeric: 100, amountMax: null, unit: "g" },
      { index: 2, amountNumeric: 2, amountMax: null, unit: "dl" },
    ]);

    expect(result.estimated).toBe(2);
    expect(result.draft.ingredients[0]).toMatchObject({
      amountNumeric: 6,
      amountEstimated: false,
    });
    expect(result.draft.ingredients[1]).toMatchObject({
      amountNumeric: 100,
      unit: "g",
      amountEstimated: true,
    });
    expect(result.draft.ingredients[2]).toMatchObject({
      amountNumeric: 2,
      unit: "dl",
      amountEstimated: true,
    });
    // The source quote stays as evidence of what the video actually said.
    expect(result.draft.ingredients[1].rawText).toBeNull();
  });

  it("never overwrites an amount the source stated", () => {
    const source = draft([ingredient("æg", { amountNumeric: 3, unit: "each" })]);
    const result = applyAmountEstimates(source, [
      { index: 0, amountNumeric: 4, amountMax: null, unit: "each" },
    ]);
    expect(result.estimated).toBe(0);
    expect(result.draft.ingredients[0].amountNumeric).toBe(3);
  });

  it("converts a US unit suggestion to Danish units", () => {
    const source = draft([ingredient("mel")]);
    const result = applyAmountEstimates(source, [
      { index: 0, amountNumeric: 1, amountMax: null, unit: "cup" },
    ]);
    expect(result.draft.ingredients[0]).toMatchObject({
      amountNumeric: 120,
      unit: "g",
      amountEstimated: true,
    });
  });

  it("rejects unknown units, unitless fractions, stale indexes and silly values", () => {
    const source = draft([ingredient("smør"), ingredient("natron")]);

    const result = applyAmountEstimates(source, [
      { index: 0, amountNumeric: 100, amountMax: null, unit: "scoop" },
      { index: 1, amountNumeric: 0.5, amountMax: null, unit: null },
      { index: 7, amountNumeric: 100, amountMax: null, unit: "g" },
      { index: 0, amountNumeric: -5, amountMax: null, unit: "g" },
      { index: 0, amountNumeric: 50_000, amountMax: null, unit: "g" },
    ]);

    expect(result.estimated).toBe(0);
    expect(result.draft.ingredients.every((row) => row.amountEstimated === false)).toBe(
      true,
    );
  });

  it("keeps the first estimate for an index and drops an inverted range", () => {
    const source = draft([ingredient("chokolade")]);
    const result = applyAmountEstimates(source, [
      { index: 0, amountNumeric: 100, amountMax: 50, unit: "g" },
      { index: 0, amountNumeric: 200, amountMax: null, unit: "g" },
    ]);
    expect(result.draft.ingredients[0]).toMatchObject({
      amountNumeric: 100,
      amountMax: null,
      amountEstimated: true,
    });
  });

  it("leaves to-taste ingredients untouched", () => {
    const source = draft([ingredient("salt", { unit: "to_taste" })]);
    const result = applyAmountEstimates(source, [
      { index: 0, amountNumeric: 1, amountMax: null, unit: "knivspids" },
    ]);
    expect(result.estimated).toBe(0);
    expect(result.draft.ingredients[0].amountNumeric).toBeNull();
  });
});

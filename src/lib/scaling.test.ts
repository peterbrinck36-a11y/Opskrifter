import { describe, expect, it } from "vitest";

import { formatIngredientAmount, scaleAmounts, sanitizeScale } from "./scaling";

describe("scaling", () => {
  it("scales amounts", () => {
    expect(scaleAmounts(1.5, null, 2)).toEqual({ amount: 3, amountMax: null });
    expect(scaleAmounts(25, 30, 0.5)).toEqual({ amount: 12.5, amountMax: 15 });
  });

  it("clamps unsafe scale factors", () => {
    expect(sanitizeScale(0)).toBe(0.1);
    expect(sanitizeScale(500)).toBe(20);
    expect(sanitizeScale(Number.NaN)).toBe(1);
  });

  it("formats scaled US amounts with fractions", () => {
    expect(
      formatIngredientAmount({
        amountNumeric: 1.5,
        amountMax: null,
        unit: "cup",
        item: "stock",
      }, { scale: 2, system: "us" }).text,
    ).toBe("3 cups");
  });

  it("formats half an egg cleanly", () => {
    expect(
      formatIngredientAmount({
        amountNumeric: 3,
        amountMax: null,
        unit: "each",
        item: "eggs",
      }, { scale: 0.5, system: "metric" }).text,
    ).toBe("1½ stk");
  });

  it("converts scaled amounts to metric", () => {
    expect(
      formatIngredientAmount({
        amountNumeric: 250,
        amountMax: null,
        unit: "g",
        item: "flour",
      }, { scale: 2, system: "metric" }).text,
    ).toBe("500 g");
  });

  it("marks AI-estimated amounts with ca.", () => {
    expect(
      formatIngredientAmount({
        amountNumeric: 100,
        amountMax: null,
        unit: "g",
        item: "smør",
        amountEstimated: true,
      }).text,
    ).toBe("ca. 100 g");

    expect(
      formatIngredientAmount({
        amountNumeric: 100,
        amountMax: null,
        unit: "g",
        item: "smør",
        amountEstimated: true,
      }, { scale: 2 }).text,
    ).toBe("ca. 200 g");

    expect(
      formatIngredientAmount({
        amountNumeric: 100,
        amountMax: null,
        unit: "g",
        item: "smør",
        amountEstimated: false,
      }).text,
    ).toBe("100 g");
  });

  it("handles amounts without units and to-taste ingredients", () => {
    expect(
      formatIngredientAmount({
        amountNumeric: null,
        amountMax: null,
        unit: "to_taste",
        item: "salt",
      }).text,
    ).toBe("efter smag");

    expect(
      formatIngredientAmount({
        amountNumeric: null,
        amountMax: null,
        unit: null,
        item: "salt",
      }).text,
    ).toBe("");
  });
});

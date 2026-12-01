import { describe, expect, it } from "vitest";

import {
  convertQuantity,
  convertTemperaturesInText,
  formatFraction,
  formatQuantity,
  formatQuantityRange,
  getUnitLabel,
  normalizeUnit,
  normalizeUnitsInText,
  unitDefinition,
} from "./units";

describe("unit normalization", () => {
  it("maps aliases to canonical keys", () => {
    expect(normalizeUnit("Tablespoons")).toBe("tbsp");
    expect(normalizeUnit("spsk")).toBe("tbsp");
    expect(normalizeUnit("tsk.")).toBe("tsp");
    expect(normalizeUnit("grams")).toBe("g");
    expect(normalizeUnit("fl. oz.")).toBe("fl_oz");
    expect(normalizeUnit("dl")).toBe("dl");
    expect(normalizeUnit(null)).toBeNull();
  });

  it("recognizes unit kinds", () => {
    expect(unitDefinition("cups")?.kind).toBe("volume");
    expect(unitDefinition("kg")?.kind).toBe("mass");
    expect(unitDefinition("cloves")?.kind).toBe("count");
    expect(unitDefinition("dåse")?.kind).toBe("count");
  });

  it("displays Danish kitchen labels", () => {
    expect(getUnitLabel("tbsp", 2)).toBe("spsk");
    expect(getUnitLabel("tsp", 1)).toBe("tsk");
    expect(getUnitLabel("clove", 3)).toBe("fed");
    expect(getUnitLabel("pinch", 1)).toBe("knivspids");
    expect(getUnitLabel("can", 2)).toBe("dåser");
    expect(getUnitLabel("to_taste")).toBe("efter smag");
  });
});

describe("fraction formatting", () => {
  it("formats common kitchen fractions", () => {
    expect(formatFraction(0.5)).toBe("½");
    expect(formatFraction(0.25)).toBe("¼");
    expect(formatFraction(1.5)).toBe("1½");
    expect(formatFraction(0.333)).toBe("⅓");
    expect(formatFraction(2)).toBe("2");
  });
});

describe("quantity conversion", () => {
  it("converts cups of flour to approximate grams", () => {
    const result = convertQuantity(1, "cup", "all-purpose flour", "metric");
    expect(result.unit).toBe("g");
    expect(result.amount).toBeCloseTo(120, 5);
    expect(result.approximate).toBe(true);
  });

  it("converts cups of milk to Danish decilitres", () => {
    const result = convertQuantity(1, "cup", "whole milk", "metric");
    expect(result.unit).toBe("dl");
    expect(result.amount).toBeCloseTo(2.4, 5);
    expect(result.approximate).toBe(false);
  });

  it("keeps Danish spoons for wet ingredients", () => {
    const result = convertQuantity(2, "tbsp", "olive oil", "metric");
    expect(result.unit).toBe("tbsp");
    expect(result.amount).toBe(2);
    expect(formatQuantity(result.amount, result.unit, "metric")).toBe("2 spsk");
  });

  it("formats Danish decimals with a comma", () => {
    expect(formatQuantity(2.4, "dl", "metric")).toBe("2,4 dl");
    expect(formatQuantity(2.5, "dl", "metric")).toBe("2½ dl");
    expect(formatQuantity(250, "g", "metric")).toBe("250 g");
  });

  it("converts grams of flour back to cups", () => {
    const result = convertQuantity(250, "g", "all-purpose flour", "us");
    expect(result.unit).toBe("cup");
    expect(result.amount).toBeCloseTo(2.083, 3);
    expect(result.approximate).toBe(true);
  });

  it("converts tablespoons of flour to grams", () => {
    const result = convertQuantity(1, "tbsp", "flour", "metric");
    expect(result.unit).toBe("g");
    expect(result.amount).toBeCloseTo(7.5, 5);
  });

  it("converts metric mass to ounces when no density is known", () => {
    const result = convertQuantity(500, "g", "mystery protein", "us");
    expect(result.unit).toBe("lb");
    expect(result.amount).toBeCloseTo(1.102, 3);
  });

  it("leaves count units alone", () => {
    const result = convertQuantity(3, "cloves", "garlic", "metric");
    expect(result).toEqual({ amount: 3, unit: "clove", approximate: false });
  });

  it("leaves already-target units alone", () => {
    const result = convertQuantity(2, "cup", "flour", "us");
    expect(result).toEqual({ amount: 2, unit: "cup", approximate: false });
  });

  it("formats ranges with one unit label", () => {
    const range = formatQuantityRange(0.5, 1, "cup", "stock", "us");
    expect(range.text).toBe("½–1 cup");
  });
});

describe("unit words in instruction text", () => {
  it("normalizes US unit words and numeric amounts to Danish", () => {
    expect(normalizeUnitsInText("Whisk ¼ tsp salt into 2 cups flour.")).toBe(
      "Whisk ¼ tsk salt into 4,8 dl flour.",
    );
    expect(normalizeUnitsInText("Add 8 oz butter and 1 lb chicken.")).toBe(
      "Add 225 g butter and 455 g chicken.",
    );
    expect(normalizeUnitsInText("Scoop 10 large tbsps of batter.")).toBe(
      "Scoop 10 large spsk of batter.",
    );
    expect(normalizeUnitsInText("Pour 8 fluid ounces of stock.")).toBe(
      "Pour 2,4 dl of stock.",
    );
  });

  it("leaves metric units and temperatures alone", () => {
    expect(normalizeUnitsInText("Bake at 180 °C for 25 minutes with 250 g flour.")).toBe(
      "Bake at 180 °C for 25 minutes with 250 g flour.",
    );
  });
});

describe("temperature conversion", () => {
  it("uses oven-friendly rounding and Danish typography", () => {
    expect(convertTemperaturesInText("Bake at 350°F.", "metric")).toBe("Bake at 175 °C.");
    expect(convertTemperaturesInText("Bake at 400°F.", "metric")).toBe("Bake at 205 °C.");
    expect(convertTemperaturesInText("Heat oven to 180°C.", "us")).toBe("Heat oven to 350 °F.");
    expect(convertTemperaturesInText("Heat oven to 220°C.", "us")).toBe("Heat oven to 425 °F.");
  });

  it("normalizes the target scale without changing it", () => {
    expect(convertTemperaturesInText("Bake at 180°C.", "metric")).toBe("Bake at 180 °C.");
    expect(convertTemperaturesInText("Bake at 350°F.", "us")).toBe("Bake at 350 °F.");
  });
});

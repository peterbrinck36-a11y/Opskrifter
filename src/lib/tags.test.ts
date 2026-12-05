import { describe, expect, it } from "vitest";

import {
  canonicalizeTag,
  MAX_RECIPE_TAGS,
  normalizeTagList,
  selectDisplayTags,
} from "./tags";

describe("canonicalizeTag", () => {
  it("maps Danish aliases to the same canonical English tag", () => {
    expect(canonicalizeTag("aftensmad")).toEqual({
      name: "Dinner",
      category: "meal",
    });
    expect(canonicalizeTag("indisk")).toEqual({
      name: "Indian",
      category: "cuisine",
    });
    expect(canonicalizeTag("vegetarisk")).toEqual({
      name: "Vegetarian",
      category: "diet",
    });
    expect(canonicalizeTag("glutenfri")).toEqual({
      name: "Gluten-free",
      category: "diet",
    });
    expect(canonicalizeTag("en pot")).toEqual({
      name: "One-pot",
      category: "method",
    });
  });

  it("treats case, hyphens and spaces as equivalent", () => {
    expect(canonicalizeTag("GLUTEN FREE")?.name).toBe("Gluten-free");
    expect(canonicalizeTag("one-pan")?.name).toBe("One-pot");
    expect(canonicalizeTag("One Pan")?.name).toBe("One-pot");
    expect(canonicalizeTag("middle-eastern")?.name).toBe("Middle Eastern");
    expect(canonicalizeTag("AIR-FRYER")?.name).toBe("Air fryer");
  });

  it("accepts object tags and rejects junk", () => {
    expect(canonicalizeTag({ name: "Pasta", category: "meal" })).toEqual({
      name: "Pasta",
      category: "other",
    });
    for (const junk of [
      "chicken",
      "beef pasta",
      "tomato",
      "sausage",
      "chorizo",
      "easy",
      "medium",
      "autumn",
      "winter",
      "spring",
      "creamy",
      "comfort food",
      "one layout",
    ]) {
      expect(canonicalizeTag(junk)).toBeNull();
    }
  });
});

describe("normalizeTagList", () => {
  it("dedupes case, hyphens and plurals", () => {
    expect(normalizeTagList(["pasta", "Pasta", "pastas"]).map((tag) => tag.name)).toEqual([
      "Pasta",
    ]);
    expect(
      normalizeTagList(["dessert", "Dessert", "Desserts"]).map((tag) => tag.name),
    ).toEqual(["Dessert"]);
    expect(
      normalizeTagList(["one-pot", "one pot", "One Pan"]).map((tag) => tag.name),
    ).toEqual(["One-pot"]);
  });

  it("orders by category priority", () => {
    const names = normalizeTagList([
      "One-pot",
      "Vegetarian",
      "Dinner",
      "Italian",
      "Soup",
    ]).map((tag) => tag.name);
    expect(names).toEqual(["Italian", "Dinner", "Vegetarian", "One-pot", "Soup"]);
  });

  it("caps the result at five tags by default", () => {
    const names = normalizeTagList([
      "Baking",
      "Italian",
      "Pasta",
      "Dinner",
      "Soup",
      "Vegetarian",
      "One-pot",
    ]).map((tag) => tag.name);
    expect(names).toHaveLength(MAX_RECIPE_TAGS);
    expect(names).toEqual([
      "Italian",
      "Dinner",
      "Vegetarian",
      "Baking",
      "One-pot",
    ]);
  });

  it("drops ingredients, difficulty, seasons, mood words and duplicates", () => {
    const tags = normalizeTagList([
      "chicken",
      "easy",
      "autumn",
      "creamy",
      "Italian",
      "italian",
      "Dinner",
      "beef pasta",
    ]);
    expect(tags).toEqual([
      { name: "Italian", category: "cuisine" },
      { name: "Dinner", category: "meal" },
    ]);
  });

  it("returns an empty list for non-arrays", () => {
    expect(normalizeTagList(undefined)).toEqual([]);
    expect(normalizeTagList("Dinner")).toEqual([]);
  });
});

describe("selectDisplayTags", () => {
  it("shows at most three tags in category order", () => {
    const tags = selectDisplayTags([
      "Baking",
      "Creamy",
      "Dessert",
      "American",
      "Vegetarian",
    ]);
    expect(tags).toEqual([
      { name: "American", category: "cuisine" },
      { name: "Dessert", category: "meal" },
      { name: "Vegetarian", category: "diet" },
    ]);
  });
});

import { describe, expect, it } from "vitest";

import {
  extractJsonLdRecipe,
  findRecipeJsonLd,
  jsonLdToDraftInput,
} from "./jsonld";

const HTML = `<!doctype html><html><head>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "name": "Example Food" },
    {
      "@type": "Recipe",
      "name": "Creamy Tomato Soup",
      "description": "A <b>silky</b> weeknight soup.",
      "image": ["https://cdn.example.com/soup.jpg"],
      "author": { "@type": "Person", "name": "Ada Cook" },
      "publisher": { "@type": "Organization", "name": "Example Food" },
      "recipeYield": "4 servings",
      "prepTime": "PT10M",
      "cookTime": "PT25M",
      "recipeIngredient": ["1 onion", "2 dl cream", "Salt to taste"],
      "recipeInstructions": [
        { "@type": "HowToStep", "text": "Chop the onion." },
        {
          "@type": "HowToSection",
          "name": "Finish",
          "itemListElement": [
            { "@type": "HowToStep", "text": "Simmer for 10 minutes." }
          ]
        }
      ],
      "recipeCuisine": "Italian",
      "recipeCategory": "Dinner",
      "keywords": "soup, comfort food",
      "suitableForDiet": "https://schema.org/VegetarianDiet",
      "nutrition": {
        "@type": "NutritionInformation",
        "calories": "310 kcal",
        "proteinContent": "12 g"
      }
    }
  ]
}
</script></head><body></body></html>`;

describe("JSON-LD recipe extraction", () => {
  it("finds a Recipe inside @graph", () => {
    const recipe = findRecipeJsonLd(HTML);
    expect(recipe).not.toBeNull();
    expect(recipe?.["@type"]).toBe("Recipe");
  });

  it("extracts fields, sections, image and nutrition", () => {
    const recipe = findRecipeJsonLd(HTML);
    expect(recipe).not.toBeNull();
    const extraction = extractJsonLdRecipe(recipe!, "https://example.com/soup");

    expect(extraction.title).toBe("Creamy Tomato Soup");
    expect(extraction.description).toBe("A silky weeknight soup.");
    expect(extraction.imageUrl).toBe("https://cdn.example.com/soup.jpg");
    expect(extraction.siteName).toBe("Example Food");
    expect(extraction.ingredients).toHaveLength(3);
    expect(extraction.steps).toHaveLength(2);
    expect(extraction.steps[1].groupName).toBe("Finish");
    expect(extraction.calories).toBe("310 kcal");
    expect(extraction.protein).toBe("12 g");
    expect(extraction.suitableForDiet).toEqual(["Vegetarian"]);
  });

  it("maps to a draft input with cuisine, meal and diet tags", () => {
    const recipe = findRecipeJsonLd(HTML);
    const draft = jsonLdToDraftInput(
      extractJsonLdRecipe(recipe!, "https://example.com/soup"),
    );
    expect(draft.title).toBe("Creamy Tomato Soup");
    expect(draft.prepMinutes).toBe("PT10M");
    expect(draft.cookMinutes).toBe("PT25M");
    expect(draft.mealType).toBe("Dinner");
    expect(Array.isArray(draft.tags)).toBe(true);
    expect(JSON.stringify(draft.tags)).toContain("Vegetarian");
    expect(draft.nutritionSource).toBe("manual");
  });

  it("returns null for pages without a recipe", () => {
    expect(findRecipeJsonLd("<html><body>No recipe here</body></html>")).toBeNull();
  });
});

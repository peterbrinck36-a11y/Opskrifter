import type { FridgeResult } from "@/lib/schemas/recipe";
import { FridgeResultSchema } from "@/lib/schemas/recipe";
import type { FridgeCatalogEntry } from "@/lib/fridge";

import { completeJson } from "./client";

/**
 * Ranks saved recipes against a free-text list of ingredients the user has.
 * The result is filtered against the real catalog by the API route.
 */
export async function rankRecipesForFridge(
  query: string,
  catalog: FridgeCatalogEntry[],
): Promise<FridgeResult> {
  const prompt = [
    "The user describes ingredients they have at home. Rank the saved recipes they could cook.",
    "Use only the recipe ids from the catalog. Never invent an id.",
    "matchedIngredients must be ingredient names from that recipe that the user has or clearly implied.",
    "missingIngredients must be the important ingredients from that recipe that the user did not mention.",
    "Treat salt, pepper, water and a basic cooking oil as pantry staples: do not list them as missing.",
    "Score 0–100 by how much of the recipe the user can already make. Include only plausible matches and at most 8 recipes.",
    "Write a short summary in English. Keep ingredient names as written in the catalog.",
    "",
    `What the user has: ${query}`,
    "",
    "Recipe catalog:",
    JSON.stringify(
      catalog.map((entry) => ({
        recipeId: entry.id,
        title: entry.title,
        tags: entry.tags,
        servings: `${entry.servings} ${entry.servingLabel}`,
        ingredients: entry.ingredients,
      })),
      null,
      2,
    ),
  ].join("\n");

  return completeJson({
    messages: [{ role: "user", content: prompt }],
    schema: FridgeResultSchema,
    maxTokens: 8_000,
    temperature: 0.2,
    label: "fridge search",
  });
}

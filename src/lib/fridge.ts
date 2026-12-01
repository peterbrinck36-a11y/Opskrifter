import {
  FridgeResultSchema,
  type FridgeMatch,
  type FridgeResult,
} from "@/lib/schemas/recipe";

export interface FridgeCatalogEntry {
  id: string;
  title: string;
  servings: number;
  servingLabel: string;
  tags: string[];
  ingredients: string[];
}

function dedupeNames(values: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const value of values) {
    const name = value.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(name);
    if (output.length >= 16) break;
  }
  return output;
}

/**
 * Removes hallucinated recipe ids and duplicate ingredient names from an AI
 * fridge ranking, and clamps scores to the contract.
 */
export function filterFridgeResult(
  result: FridgeResult,
  catalog: FridgeCatalogEntry[],
): FridgeResult {
  const parsed = FridgeResultSchema.parse({
    summary: result.summary,
    results: result.results.map((match) => ({
      ...match,
      score: Number.isFinite(match.score)
        ? Math.min(100, Math.max(0, match.score))
        : 0,
    })),
  });
  const known = new Set(catalog.map((entry) => entry.id));
  const seen = new Set<string>();
  const results: FridgeResult["results"] = [];

  for (const match of parsed.results) {
    if (!known.has(match.recipeId) || seen.has(match.recipeId)) continue;
    seen.add(match.recipeId);

    const matched = dedupeNames(match.matchedIngredients);
    const matchedKeys = new Set(matched.map((name) => name.toLowerCase()));
    const missing = dedupeNames(match.missingIngredients).filter(
      (name) => !matchedKeys.has(name.toLowerCase()),
    );

    results.push({
      ...match,
      score: Math.round(Math.min(100, Math.max(0, match.score))),
      matchedIngredients: matched,
      missingIngredients: missing,
    });
    if (results.length >= 8) break;
  }

  return {
    summary: parsed.summary?.trim() || null,
    results,
  };
}

export interface FridgeSearchMatch extends FridgeMatch {
  title: string;
  servings: number;
  servingLabel: string;
}

export interface FridgeSearchResponse {
  summary: string | null;
  results: FridgeSearchMatch[];
}

/** Adds the display fields a result card needs without trusting the model for them. */
export function attachFridgeCatalog(
  result: FridgeResult,
  catalog: FridgeCatalogEntry[],
): FridgeSearchResponse {
  const byId = new Map(catalog.map((entry) => [entry.id, entry]));
  return {
    summary: result.summary,
    results: result.results.flatMap((match) => {
      const entry = byId.get(match.recipeId);
      return entry
        ? [
            {
              ...match,
              title: entry.title,
              servings: entry.servings,
              servingLabel: entry.servingLabel,
            },
          ]
        : [];
    }),
  };
}

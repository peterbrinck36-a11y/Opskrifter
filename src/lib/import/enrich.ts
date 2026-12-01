import { normalizeTags } from "@/lib/import/normalize";
import type {
  RecipeDraft,
  RecipeEnrichment,
} from "@/lib/schemas/recipe";

/** True when an imported recipe still lacks the metadata the vault expects. */
export function needsEnrichment(draft: RecipeDraft): boolean {
  const tags = draft.tags ?? [];
  const hasMacros = [draft.calories, draft.proteinG, draft.carbsG, draft.fatG].some(
    (value) => value !== null && value !== undefined,
  );
  return (
    tags.length < 3 ||
    !draft.cuisine ||
    !draft.mealType ||
    !hasMacros
  );
}

/**
 * Merges AI enrichment into a normalized draft. Source-provided nutrition wins;
 * AI macros are only used when the source had none at all.
 */
export function mergeEnrichment(
  draft: RecipeDraft,
  enrichment: RecipeEnrichment,
): RecipeDraft {
  const tags = normalizeTags([...(draft.tags ?? []), ...enrichment.tags]);
  const hasSourceNutrition = [
    draft.calories,
    draft.proteinG,
    draft.carbsG,
    draft.fatG,
  ].some((value) => value !== null && value !== undefined);

  const aiNutrition = {
    calories: enrichment.calories,
    proteinG: enrichment.proteinG,
    carbsG: enrichment.carbsG,
    fatG: enrichment.fatG,
  };
  const hasAiNutrition = Object.values(aiNutrition).some(
    (value) => value !== null && value !== undefined,
  );

  const prepMinutes = draft.prepMinutes ?? enrichment.prepMinutes;
  const cookMinutes = draft.cookMinutes ?? enrichment.cookMinutes;
  const totalMinutes =
    draft.totalMinutes ??
    enrichment.totalMinutes ??
    (prepMinutes !== null || cookMinutes !== null
      ? (prepMinutes ?? 0) + (cookMinutes ?? 0)
      : null);

  return {
    ...draft,
    tags,
    cuisine: draft.cuisine ?? enrichment.cuisine,
    mealType: draft.mealType ?? enrichment.mealType,
    difficulty: draft.difficulty ?? enrichment.difficulty,
    prepMinutes,
    cookMinutes,
    totalMinutes,
    ...(hasSourceNutrition || !hasAiNutrition
      ? {}
      : { ...aiNutrition, nutritionSource: "ai" as const }),
  };
}

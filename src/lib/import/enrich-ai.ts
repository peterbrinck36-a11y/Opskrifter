import { enrichRecipeWithAi } from "@/lib/ai/recipe";
import { isAiConfigured } from "@/lib/ai/client";
import type { RecipeDraft } from "@/lib/schemas/recipe";

import { mergeEnrichment, needsEnrichment } from "./enrich";

export interface EnrichmentResult {
  draft: RecipeDraft;
  applied: boolean;
  warning?: string;
}

/**
 * Adds AI tags and estimated macros when an import is missing them. Enrichment
 * is best-effort: a failure must never block saving the recipe.
 */
export async function enrichDraftWithAi(
  draft: RecipeDraft,
): Promise<EnrichmentResult> {
  if (!needsEnrichment(draft) || !isAiConfigured()) {
    return { draft, applied: false };
  }

  try {
    const enrichment = await enrichRecipeWithAi(draft);
    return {
      draft: mergeEnrichment(draft, enrichment),
      applied: true,
    };
  } catch (error) {
    return {
      draft,
      applied: false,
      warning:
        error instanceof Error
          ? `Tags and nutrition could not be estimated: ${error.message}`
          : "Tags and nutrition could not be estimated.",
    };
  }
}

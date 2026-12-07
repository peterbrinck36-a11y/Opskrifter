import type { RecipeAmountEstimates, RecipeDraft } from "@/lib/schemas/recipe";
import { normalizeUnit, unitDefinition } from "@/lib/units";

import { toDanishIngredient } from "./normalize";

export interface AmountEstimateResult {
  draft: RecipeDraft;
  /** How many ingredients got an AI-suggested amount. */
  estimated: number;
}

/**
 * Ingredient positions whose quantity the source never stated. `to_taste`
 * ingredients already say everything the source says, so they are left alone.
 */
export function missingAmountIndexes(draft: RecipeDraft): number[] {
  const indexes: number[] = [];
  draft.ingredients.forEach((ingredient, index) => {
    if (ingredient.amountNumeric !== null) return;
    if (normalizeUnit(ingredient.unit) === "to_taste") return;
    indexes.push(index);
  });
  return indexes;
}

function plausibleAmount(value: number): boolean {
  return Number.isFinite(value) && value > 0 && value <= 10_000;
}

/**
 * Merges AI-suggested amounts into a draft. Purely deterministic guards decide
 * what is accepted: only ingredients without an amount, only known Danish
 * units, only sane magnitudes, and a unitless suggestion must be a whole count.
 * Every accepted amount is flagged `amountEstimated` so the UI can mark it.
 */
export function applyAmountEstimates(
  draft: RecipeDraft,
  estimates: RecipeAmountEstimates["amounts"],
): AmountEstimateResult {
  const targets = new Set(missingAmountIndexes(draft));
  const accepted = new Map<number, { amount: number; amountMax: number | null; unit: string | null }>();

  for (const estimate of estimates) {
    const index = estimate.index;
    if (accepted.has(index) || !targets.has(index)) continue;
    if (!plausibleAmount(estimate.amountNumeric)) continue;

    const unitText = estimate.unit?.trim() ?? "";
    // `normalizeUnit` passes unknown words through, so check the registry.
    if (unitText && !unitDefinition(unitText)) continue;
    const unit = unitText ? normalizeUnit(unitText) : null;
    if (unit === "to_taste") continue;
    if (!unit && !Number.isInteger(estimate.amountNumeric)) continue;

    const amountMax =
      estimate.amountMax !== null &&
      plausibleAmount(estimate.amountMax) &&
      estimate.amountMax >= estimate.amountNumeric
        ? estimate.amountMax
        : null;

    accepted.set(index, {
      amount: estimate.amountNumeric,
      amountMax,
      unit,
    });
  }

  if (accepted.size === 0) return { draft, estimated: 0 };

  const ingredients = draft.ingredients.map((ingredient, index) => {
    const estimate = accepted.get(index);
    if (!estimate) return ingredient;
    return toDanishIngredient({
      ...ingredient,
      amountNumeric: estimate.amount,
      amountMax: estimate.amountMax,
      unit: estimate.unit,
      amountEstimated: true,
    });
  });

  return {
    draft: { ...draft, ingredients },
    estimated: accepted.size,
  };
}

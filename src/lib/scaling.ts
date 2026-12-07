import {
  formatQuantityRange,
  normalizeUnit,
  type UnitSystem,
} from "./units";

/**
 * Serving scaling. Pure and deterministic; used by both server rendering and
 * client-side Cook Mode so amounts update instantly.
 */

export const SCALE_PRESETS = [0.5, 1, 2, 3] as const;
export type ScalePreset = (typeof SCALE_PRESETS)[number];

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 20;

export function sanitizeScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
  return Math.round(clamped * 100) / 100;
}

export function formatScaleLabel(scale: number): string {
  const rounded = sanitizeScale(scale);
  return `${Number(rounded.toFixed(2))}×`;
}

export interface ScaledAmount {
  amount: number | null;
  amountMax: number | null;
}

export function scaleAmounts(
  amount: number | null,
  amountMax: number | null,
  scale: number,
): ScaledAmount {
  const factor = sanitizeScale(scale);
  return {
    amount: amount === null ? null : amount * factor,
    amountMax: amountMax === null ? null : amountMax * factor,
  };
}

export interface AmountDisplayOptions {
  scale?: number;
  system?: UnitSystem;
}

export interface AmountDisplay {
  text: string;
  approximate: boolean;
}

export interface IngredientAmountSource {
  amountNumeric: number | null;
  amountMax: number | null;
  unit: string | null;
  item: string;
  /** The source never stated this amount; AI suggested it. Shown as `ca.`. */
  amountEstimated?: boolean;
}

/**
 * Format an ingredient amount for display at the current scale/system.
 * Returns an empty string when the ingredient has no amount.
 */
export function formatIngredientAmount(
  ingredient: IngredientAmountSource,
  { scale = 1, system = "metric" }: AmountDisplayOptions = {},
): AmountDisplay {
  const { amount, amountMax } = scaleAmounts(
    ingredient.amountNumeric,
    ingredient.amountMax,
    scale,
  );

  if (amount === null) {
    if (normalizeUnit(ingredient.unit) === "to_taste") {
      return { text: "efter smag", approximate: false };
    }
    if (ingredient.unit) return { text: ingredient.unit, approximate: false };
    return { text: "", approximate: false };
  }

  const scaledMax = amountMax !== null && amountMax > amount ? amountMax : null;
  const display = formatQuantityRange(amount, scaledMax, ingredient.unit, ingredient.item, system);
  if (!ingredient.amountEstimated || display.text.startsWith("≈")) return display;
  return { text: `ca. ${display.text}`, approximate: true };
}

/** Human-readable serving count, e.g. "4 servings" or "12 cookies". */
export function formatServings(servings: number, label = "servings"): string {
  const value = Number.isInteger(servings) ? String(servings) : String(Number(servings.toFixed(1))).replace(".", ",");
  return `${value} ${label}`;
}

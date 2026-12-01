/**
 * Deterministic kitchen unit engine.
 *
 * Pure functions only — safe to import from client components. No AI, no I/O.
 *
 * Kitchen-standard conversions are used deliberately (1 cup = 240 ml,
 * 1 tbsp = 15 ml, 1 tsp = 5 ml) so metric output is clean and matches the
 * density table below. Mass conversions use exact avoirdupois factors.
 */

export type UnitSystem = "us" | "metric";
export type UnitKind = "volume" | "mass" | "count" | "other";
export type TemperatureScale = "F" | "C";

/**
 * Danish kitchen units are the display standard. Canonical keys stay stable
 * (English/internal) so imported US recipes and stored data normalize cleanly;
 * `one`/`many` are the Danish labels shown to the user.
 */

export interface UnitDefinition {
  key: string;
  kind: UnitKind;
  system: UnitSystem;
  /** Factor to the base unit: ml for volume, g for mass. */
  toBase: number;
  one: string;
  many: string;
  aliases: readonly string[];
}

export const UNITS = {
  tsp: {
    key: "tsp",
    kind: "volume",
    system: "us",
    toBase: 5,
    one: "tsk",
    many: "tsk",
    aliases: ["tsp", "tsps", "teaspoon", "teaspoons", "t", "tsk", "tsk.", "teske", "teskeer"],
  },
  tbsp: {
    key: "tbsp",
    kind: "volume",
    system: "us",
    toBase: 15,
    one: "spsk",
    many: "spsk",
    aliases: [
      "tbsp",
      "tbsps",
      "tbs",
      "tablespoon",
      "tablespoons",
      "spsk",
      "spsk.",
      "spiseskefuld",
      "spiseske",
      "spiseskeer",
    ],
  },
  fl_oz: {
    key: "fl_oz",
    kind: "volume",
    system: "us",
    toBase: 30,
    one: "fl oz",
    many: "fl oz",
    aliases: ["fl oz", "floz", "fluid ounce", "fluid ounces"],
  },
  cup: {
    key: "cup",
    kind: "volume",
    system: "us",
    toBase: 240,
    one: "cup",
    many: "cups",
    aliases: ["cup", "cups", "c"],
  },
  qt: {
    key: "qt",
    kind: "volume",
    system: "us",
    toBase: 960,
    one: "qt",
    many: "qt",
    aliases: ["qt", "qts", "quart", "quarts"],
  },
  gal: {
    key: "gal",
    kind: "volume",
    system: "us",
    toBase: 3840,
    one: "gal",
    many: "gal",
    aliases: ["gal", "gals", "gallon", "gallons"],
  },
  oz: {
    key: "oz",
    kind: "mass",
    system: "us",
    toBase: 28.349523125,
    one: "oz",
    many: "oz",
    aliases: ["oz", "ounce", "ounces"],
  },
  lb: {
    key: "lb",
    kind: "mass",
    system: "us",
    toBase: 453.59237,
    one: "lb",
    many: "lb",
    aliases: ["lb", "lbs", "pound", "pounds"],
  },
  stick: {
    key: "stick",
    kind: "mass",
    system: "us",
    toBase: 113.4,
    one: "stick",
    many: "sticks",
    aliases: ["stick", "sticks"],
  },
  g: {
    key: "g",
    kind: "mass",
    system: "metric",
    toBase: 1,
    one: "g",
    many: "g",
    aliases: ["g", "gr", "gram", "grams", "gramme", "grammes"],
  },
  kg: {
    key: "kg",
    kind: "mass",
    system: "metric",
    toBase: 1000,
    one: "kg",
    many: "kg",
    aliases: ["kg", "kgs", "kilo", "kilos", "kilogram", "kilograms"],
  },
  ml: {
    key: "ml",
    kind: "volume",
    system: "metric",
    toBase: 1,
    one: "ml",
    many: "ml",
    aliases: ["ml", "mls", "milliliter", "milliliters", "millilitre", "millilitres"],
  },
  dl: {
    key: "dl",
    kind: "volume",
    system: "metric",
    toBase: 100,
    one: "dl",
    many: "dl",
    aliases: ["dl", "deciliter", "deciliters", "decilitre", "decilitres"],
  },
  l: {
    key: "l",
    kind: "volume",
    system: "metric",
    toBase: 1000,
    one: "l",
    many: "l",
    aliases: ["l", "lt", "ltr", "liter", "liters", "litre", "litres"],
  },
  each: {
    key: "each",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "stk",
    many: "stk",
    aliases: ["each", "ea", "whole", "stk", "stk.", "styk", "stykke", "stykker"],
  },
  pinch: {
    key: "pinch",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "knivspids",
    many: "knivspidser",
    aliases: ["pinch", "pinches", "knivspids", "knivspidser", "nip"],
  },
  dash: {
    key: "dash",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "stænk",
    many: "stænk",
    aliases: ["dash", "dashes", "stænk"],
  },
  clove: {
    key: "clove",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "fed",
    many: "fed",
    aliases: ["clove", "cloves", "fed"],
  },
  can: {
    key: "can",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "dåse",
    many: "dåser",
    aliases: ["can", "cans", "tin", "tins", "dåse", "dåser"],
  },
  slice: {
    key: "slice",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "skive",
    many: "skiver",
    aliases: ["slice", "slices", "skive", "skiver"],
  },
  sprig: {
    key: "sprig",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "kvist",
    many: "kviste",
    aliases: ["sprig", "sprigs", "kvist", "kviste"],
  },
  bunch: {
    key: "bunch",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "bundt",
    many: "bundter",
    aliases: ["bunch", "bunches", "bundt", "bundter"],
  },
  head: {
    key: "head",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "hoved",
    many: "hoveder",
    aliases: ["head", "heads", "hoved", "hoveder"],
  },
  stalk: {
    key: "stalk",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "stilk",
    many: "stilke",
    aliases: ["stalk", "stalks", "stilk", "stilke"],
  },
  fillet: {
    key: "fillet",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "filet",
    many: "fileter",
    aliases: ["fillet", "fillets", "filet", "fileter"],
  },
  piece: {
    key: "piece",
    kind: "count",
    system: "us",
    toBase: 1,
    one: "stk",
    many: "stk",
    aliases: ["piece", "pieces"],
  },
  to_taste: {
    key: "to_taste",
    kind: "other",
    system: "us",
    toBase: 0,
    one: "efter smag",
    many: "efter smag",
    aliases: ["to taste", "as needed", "as desired", "efter smag", "smag til"],
  },
} as const satisfies Record<string, UnitDefinition>;

export type CanonicalUnit = keyof typeof UNITS;

const ALIAS_TO_KEY = new Map<string, string>();
for (const definition of Object.values(UNITS)) {
  for (const alias of definition.aliases) {
    ALIAS_TO_KEY.set(alias, definition.key);
  }
}

/** Normalize a free-text unit to a canonical key, or a cleaned raw string. */
export function normalizeUnit(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;
  return ALIAS_TO_KEY.get(cleaned) ?? cleaned;
}

export function unitDefinition(unit: string | null | undefined): UnitDefinition | null {
  const key = normalizeUnit(unit);
  if (!key) return null;
  return (UNITS as Record<string, UnitDefinition>)[key] ?? null;
}

export function getUnitLabel(
  unit: string | null | undefined,
  amount: number | null = null,
): string {
  const definition = unitDefinition(unit);
  if (!definition) return normalizeUnit(unit) ?? "";
  const singular = amount !== null && Math.abs(amount - 1) < 1e-9;
  return singular ? definition.one : definition.many;
}

/* -------------------------------------------------------------------------- */
/* Ingredient densities (approximate, for cup ↔ gram conversions)             */
/* -------------------------------------------------------------------------- */

export interface DensityEntry {
  test: RegExp;
  gramsPerCup: number;
  kind: "dry" | "liquid";
}

export const DENSITIES: readonly DensityEntry[] = [
  { test: /\bbrown sugar\b|\bmørk rør? sukker\b|\bfarin\b/, gramsPerCup: 220, kind: "dry" },
  { test: /\bpowdered sugar\b|\bconfectioners\b|\bicing sugar\b|\bflormelis\b/, gramsPerCup: 120, kind: "dry" },
  { test: /\bgranulated sugar\b|\bcaster sugar\b|\bsugar\b|\bsukker\b/, gramsPerCup: 200, kind: "dry" },
  { test: /\balmond flour\b|\bmandelmel\b/, gramsPerCup: 96, kind: "dry" },
  { test: /\bbreadcrumbs?\b|\bpanko\b|\brasp\b/, gramsPerCup: 108, kind: "dry" },
  { test: /\bcornstarch\b|\bcorn flour\b|\bmaizena\b/, gramsPerCup: 120, kind: "dry" },
  { test: /\bcocoa\b|\bkakao\b/, gramsPerCup: 85, kind: "dry" },
  { test: /\bflour\b|\bmaida\b|\b(hvede)?mel\b/, gramsPerCup: 120, kind: "dry" },
  { test: /\bpeanut butter\b|\btahini\b|\bjordnøddesmør\b/, gramsPerCup: 256, kind: "liquid" },
  { test: /\bbutter\b|\bghee\b|\bsmør\b/, gramsPerCup: 227, kind: "dry" },
  { test: /\bhoney\b|\bmaple syrup\b|\bmolasses\b|\bgolden syrup\b|\bhonning\b|\blønnesirup\b/, gramsPerCup: 340, kind: "liquid" },
  { test: /\bolive oil\b|\bvegetable oil\b|\bsunflower oil\b|\bsesame oil\b|\boil\b|\bolivenolie\b|\b(raps|solsikke|sesam)olie\b/, gramsPerCup: 224, kind: "liquid" },
  { test: /\bmilk\b|\bcream\b|\bbuttermilk\b|\byogurt\b|\byoghurt\b|\bsour cream\b|\bmælk\b|\bfløde\b|\btykmælk\b|\byoghurt\b/, gramsPerCup: 240, kind: "liquid" },
  { test: /\bwater\b|\bstock\b|\bbroth\b|\bwine\b|\bjuice\b|\bvand\b|\bbouillon\b|\bfond\b|\bvin\b|\bsaft\b/, gramsPerCup: 240, kind: "liquid" },
  { test: /\brice\b|\bris\b/, gramsPerCup: 185, kind: "dry" },
  { test: /\boats?\b|\brolled oats\b|\bhavregryn\b/, gramsPerCup: 90, kind: "dry" },
  { test: /\bchocolate chips?\b|\bchokolade\b/, gramsPerCup: 170, kind: "dry" },
  { test: /\bparmesan\b|\bgrated cheese\b|\brevet ost\b|\bost\b/, gramsPerCup: 100, kind: "dry" },
];

export function findDensity(item: string): DensityEntry | null {
  const haystack = item.toLowerCase();
  for (const entry of DENSITIES) {
    if (entry.test.test(haystack)) return entry;
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Number formatting                                                          */
/* -------------------------------------------------------------------------- */

const VULGAR_FRACTIONS: Record<string, string> = {
  "1/2": "½",
  "1/3": "⅓",
  "2/3": "⅔",
  "1/4": "¼",
  "3/4": "¾",
  "1/5": "⅕",
  "2/5": "⅖",
  "3/5": "⅗",
  "4/5": "⅘",
  "1/6": "⅙",
  "5/6": "⅚",
  "1/8": "⅛",
  "3/8": "⅜",
  "5/8": "⅝",
  "7/8": "⅞",
};

const FRACTION_DENOMINATORS = [2, 3, 4, 8];

function formatDecimal(value: number, maxDecimals = 2): string {
  const rounded = Number(value.toFixed(maxDecimals));
  return String(rounded).replace(".", ",");
}

/** Format a number using common kitchen fractions, e.g. 1.5 → 1½. */
export function formatFraction(value: number, maxDenominator = 8): string {
  if (!Number.isFinite(value)) return "";
  if (Math.abs(value) < 0.01) return "0";

  const sign = value < 0 ? "-" : "";
  const absolute = Math.abs(value);
  const whole = Math.floor(absolute);
  const remainder = absolute - whole;

  if (remainder < 0.01) return `${sign}${whole}`;

  let best: { numerator: number; denominator: number; error: number } | null = null;
  for (const denominator of FRACTION_DENOMINATORS) {
    if (denominator > maxDenominator) continue;
    const numerator = Math.round(remainder * denominator);
    if (numerator <= 0 || numerator >= denominator) continue;
    const error = Math.abs(remainder - numerator / denominator);
    if (!best || error < best.error) best = { numerator, denominator, error };
  }

  if (!best || best.error > 0.015) {
    return `${sign}${formatDecimal(absolute, 2)}`;
  }

  const fraction = VULGAR_FRACTIONS[`${best.numerator}/${best.denominator}`];
  if (!fraction) return `${sign}${formatDecimal(absolute, 2)}`;
  return `${sign}${whole > 0 ? whole : ""}${fraction}`;
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** Format a number for a given unit + target system, without the unit label. */
export function formatAmountNumber(
  amount: number,
  unit: string | null | undefined,
  system: UnitSystem,
): string {
  const definition = unitDefinition(unit);
  const key = definition?.key ?? normalizeUnit(unit);

  if (!definition) {
    return system === "us" ? formatFraction(amount) : formatDecimal(amount, 2);
  }

  if (system === "us") return formatFraction(amount);

  switch (key) {
    case "g":
      if (amount < 1) return formatDecimal(amount, 2);
      if (amount < 10) return formatDecimal(amount, 1);
      if (amount < 100) return String(Math.round(amount));
      return String(roundTo(amount, 5));
    case "kg":
      if (amount < 10) return formatDecimal(amount, 2);
      if (amount < 100) return formatDecimal(amount, 1);
      return String(Math.round(amount));
    case "ml":
      if (amount < 10) return formatDecimal(amount, 1);
      if (amount < 100) return String(roundTo(amount, 5));
      return String(roundTo(amount, 10));
    case "dl":
      if (amount < 10) {
        const fraction = formatFraction(amount);
        if (!fraction.includes(",")) return fraction;
        return formatDecimal(amount, 1);
      }
      return formatDecimal(amount, 1);
    case "l":
      if (amount < 10) return formatDecimal(amount, 2);
      return formatDecimal(amount, 1);
    case "oz":
    case "lb":
      if (amount < 10) return formatDecimal(amount, 1);
      return String(Math.round(amount));
    default:
      if (amount < 10) return formatFraction(amount);
      return String(Math.round(amount));
  }
}

/* -------------------------------------------------------------------------- */
/* Conversion                                                                 */
/* -------------------------------------------------------------------------- */

export interface ConvertedQuantity {
  amount: number;
  unit: string | null;
  approximate: boolean;
}

/**
 * Convert a quantity to the requested display system. Count-like and unknown
 * units are left untouched. Density-based cup↔gram conversions are approximate.
 */
export function convertQuantity(
  amount: number,
  unit: string | null | undefined,
  item: string,
  target: UnitSystem,
): ConvertedQuantity {
  const key = normalizeUnit(unit);
  const definition = unitDefinition(key);

  if (!definition || definition.kind === "count" || definition.kind === "other") {
    return { amount, unit: key, approximate: false };
  }

  const density = findDensity(item);

  if (target === "metric") {
    // Keep already-metric units, normalizing to the most readable Danish unit.
    if (definition.key === "g") {
      if (amount >= 1000) return { amount: amount / 1000, unit: "kg", approximate: false };
      return { amount, unit: "g", approximate: false };
    }
    if (definition.key === "kg") {
      return { amount, unit: "kg", approximate: false };
    }
    if (definition.key === "ml") {
      if (amount >= 1000) return { amount: amount / 1000, unit: "l", approximate: false };
      return { amount, unit: "ml", approximate: false };
    }
    if (definition.key === "dl") {
      if (amount >= 10) return { amount: amount / 10, unit: "l", approximate: false };
      return { amount, unit: "dl", approximate: false };
    }
    if (definition.key === "l") {
      return { amount, unit: "l", approximate: false };
    }

    // Danish spoons are 1:1 with US tablespoons/teaspoons (15 ml / 5 ml).
    if (definition.key === "tbsp" || definition.key === "tsp") {
      if (density?.kind === "dry") {
        const perUnit =
          definition.key === "tbsp" ? density.gramsPerCup / 16 : density.gramsPerCup / 48;
        const grams = amount * perUnit;
        if (grams >= 1000) {
          return { amount: grams / 1000, unit: "kg", approximate: true };
        }
        return { amount: grams, unit: "g", approximate: true };
      }
      return { amount, unit: definition.key, approximate: false };
    }

    if (definition.kind === "mass") {
      const grams = amount * definition.toBase;
      if (grams >= 1000) {
        return { amount: grams / 1000, unit: "kg", approximate: false };
      }
      return { amount: grams, unit: "g", approximate: false };
    }

    // US volume → Danish decilitres/litres. Dry staples become grams.
    if (definition.key === "cup" && density?.kind === "dry") {
      const grams = amount * density.gramsPerCup;
      if (grams >= 1000) {
        return { amount: grams / 1000, unit: "kg", approximate: true };
      }
      return { amount: grams, unit: "g", approximate: true };
    }

    const ml = amount * definition.toBase;
    if (ml >= 1000) return { amount: ml / 1000, unit: "l", approximate: false };
    if (ml >= 100) return { amount: ml / 100, unit: "dl", approximate: false };
    return { amount: ml, unit: "ml", approximate: false };
  }

  // Target US is kept for internal comparisons/tests only; the UI is Danish.
  if (definition.system === target) {
    return { amount, unit: definition.key, approximate: false };
  }

  if (definition.kind === "mass") {
    const grams = amount * definition.toBase;
    if (density) {
      const cups = grams / density.gramsPerCup;
      if (cups >= 0.25) return { amount: cups, unit: "cup", approximate: true };
      const tbsp = cups * 16;
      if (tbsp >= 1) return { amount: tbsp, unit: "tbsp", approximate: true };
      return { amount: cups * 48, unit: "tsp", approximate: true };
    }
    const ounces = grams / 28.349523125;
    if (ounces >= 16) return { amount: ounces / 16, unit: "lb", approximate: false };
    return { amount: ounces, unit: "oz", approximate: false };
  }

  const ml = amount * definition.toBase;
  const cups = ml / 240;
  if (cups >= 0.25) return { amount: cups, unit: "cup", approximate: false };
  const tbsp = ml / 15;
  if (tbsp >= 1) return { amount: tbsp, unit: "tbsp", approximate: false };
  return { amount: ml / 5, unit: "tsp", approximate: false };
}

/** Format a single amount with its unit, e.g. "1½ cups" or "≈ 180 g". */
export function formatQuantity(
  amount: number,
  unit: string | null | undefined,
  system: UnitSystem,
): string {
  const number = formatAmountNumber(amount, unit, system);
  const label = getUnitLabel(unit, amount);
  return label ? `${number} ${label}` : number;
}

/** Format a converted quantity, adding "≈" when density-based. */
export function formatConvertedQuantity(converted: ConvertedQuantity, system: UnitSystem): string {
  const text = formatQuantity(converted.amount, converted.unit, system);
  return converted.approximate ? `≈ ${text}` : text;
}

/**
 * Convert and format an amount range (e.g. 25–30 g) in one pass.
 * `unit` is the original unit; both bounds are converted consistently.
 */
export function formatQuantityRange(
  min: number,
  max: number | null | undefined,
  unit: string | null | undefined,
  item: string,
  target: UnitSystem,
): { text: string; approximate: boolean } {
  const first = convertQuantity(min, unit, item, target);
  const hasRange = max !== null && max !== undefined && Math.abs(max - min) > 1e-9;

  if (!hasRange) {
    return {
      text: formatConvertedQuantity(first, target),
      approximate: first.approximate,
    };
  }

  const second = convertQuantity(max, unit, item, target);
  const label = getUnitLabel(first.unit, Math.max(first.amount, second.amount));
  const numbers = `${formatAmountNumber(first.amount, first.unit, target)}–${formatAmountNumber(
    second.amount,
    second.unit,
    target,
  )}`;
  const text = `${first.approximate ? "≈ " : ""}${numbers}${label ? ` ${label}` : ""}`;
  return { text, approximate: first.approximate };
}

/* -------------------------------------------------------------------------- */
/* Unit normalization inside instruction text                                 */
/* -------------------------------------------------------------------------- */

const TEXT_AMOUNT = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞])`;

const UNICODE_AMOUNTS: Record<string, number> = {
  "¼": 0.25,
  "½": 0.5,
  "¾": 0.75,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "⅛": 0.125,
  "⅜": 0.375,
  "⅝": 0.625,
  "⅞": 0.875,
};

function parseTextAmount(token: string): number | null {
  const trimmed = token.trim();
  if (trimmed in UNICODE_AMOUNTS) return UNICODE_AMOUNTS[trimmed];

  const mixed = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const whole = Number(mixed[1]);
    const numerator = Number(mixed[2]);
    const denominator = Number(mixed[3]);
    if (denominator === 0) return null;
    return whole + numerator / denominator;
  }

  const fraction = trimmed.match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (denominator === 0) return null;
    return Number(fraction[1]) / denominator;
  }

  const numeric = Number(trimmed.replace(",", "."));
  return Number.isFinite(numeric) ? numeric : null;
}

function replaceQuantityInText(
  text: string,
  unitPattern: string,
  unit: string,
): string {
  const pattern = new RegExp(
    `(?<![\\w])(${TEXT_AMOUNT})\\s*(?:${unitPattern})(?![a-z])`,
    "gi",
  );
  return text.replace(pattern, (match, token: string) => {
    const amount = parseTextAmount(token);
    if (amount === null) return match;
    const converted = convertQuantity(amount, unit, "", "metric");
    return formatConvertedQuantity(converted, "metric");
  });
}

/**
 * Normalize US unit words inside free-form instruction text to Danish kitchen
 * units, converting numeric cup/ounce/pound amounts where the unit is known.
 * Existing Danish/metric units are preserved.
 */
export function normalizeUnitsInText(text: string): string {
  let output = text;

  output = replaceQuantityInText(
    output,
    String.raw`fluid\s+ounces?|fl\.?\s*oz`,
    "fl_oz",
  );
  output = replaceQuantityInText(output, String.raw`cups?|c\.`, "cup");
  output = replaceQuantityInText(output, String.raw`pounds?|lbs?`, "lb");
  output = replaceQuantityInText(output, String.raw`ounces?|oz`, "oz");
  output = replaceQuantityInText(output, String.raw`quarts?|qts?`, "qt");
  output = replaceQuantityInText(output, String.raw`gallons?|gal`, "gal");
  output = replaceQuantityInText(
    output,
    String.raw`sticks?\s+of\s+butter`,
    "stick",
  );

  output = output.replace(/\b(?:tablespoons?|tbsps?|tbsp|tbs)\b/gi, "spsk");
  output = output.replace(/\b(?:teaspoons?|tsps?|tsp)\b/gi, "tsk");
  output = output.replace(/\bkilograms?\b/gi, "kg");
  output = output.replace(/\bgrams?\b/gi, "g");
  output = output.replace(/\bdecilit(?:er|re)s?\b/gi, "dl");
  output = output.replace(/\bmillilit(?:er|re)s?\b/gi, "ml");
  output = output.replace(/\blit(?:er|re)s?\b/gi, "l");

  return output;
}

/* -------------------------------------------------------------------------- */
/* Temperature                                                                */
/* -------------------------------------------------------------------------- */

export function fahrenheitToCelsius(fahrenheit: number): number {
  return ((fahrenheit - 32) * 5) / 9;
}

export function celsiusToFahrenheit(celsius: number): number {
  return (celsius * 9) / 5 + 32;
}

/** Oven-friendly rounding with Danish typography: °F→°C to 5°, °C→°F to 25°. */
export function formatTemperature(
  value: number,
  from: TemperatureScale,
  target: UnitSystem,
): string {
  if (from === "F" && target === "metric") {
    const celsius = roundTo(fahrenheitToCelsius(value), 5);
    return `${celsius} °C`;
  }
  if (from === "C" && target === "us") {
    const fahrenheit = roundTo(celsiusToFahrenheit(value), 25);
    return `${fahrenheit} °F`;
  }
  return `${value} °${from}`;
}

const FAHRENHEIT_PATTERN = /\b(\d{2,3})\s*(?:°|º|degrees?\s*)?F(?:ahrenheit)?\b/gi;
const CELSIUS_PATTERN = /\b(\d{2,3})\s*(?:°|º|degrees?\s*)?C(?:elsius)?\b/gi;

/** Convert every oven temperature in a step to the target scale. */
export function convertTemperaturesInText(text: string, target: UnitSystem): string {
  if (target === "metric") {
    const normalized = text.replace(CELSIUS_PATTERN, (_match, value: string) =>
      formatTemperature(Number(value), "C", "metric"),
    );
    return normalized.replace(FAHRENHEIT_PATTERN, (_match, value: string) =>
      formatTemperature(Number(value), "F", "metric"),
    );
  }
  const normalized = text.replace(FAHRENHEIT_PATTERN, (_match, value: string) =>
    formatTemperature(Number(value), "F", "us"),
  );
  return normalized.replace(CELSIUS_PATTERN, (_match, value: string) =>
    formatTemperature(Number(value), "C", "us"),
  );
}

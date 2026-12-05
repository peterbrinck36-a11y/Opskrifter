import type { TagCategory } from "@/lib/schemas/recipe";

/**
 * Controlled tag vocabulary.
 *
 * Tags are English metadata that answer what cuisine, meal, diet, method or
 * dish type a recipe is. They are intentionally a fixed allowlist: arbitrary
 * keywords (ingredients, difficulty, seasons, mood words) are dropped at every
 * boundary instead of becoming noisy library filters.
 *
 * This module is client-safe. It only imports a type from the schema module.
 */

export const MAX_RECIPE_TAGS = 5;
export const MAX_DISPLAY_TAGS = 3;

export interface CanonicalTag {
  name: string;
  category: TagCategory;
}

export const TAG_CATEGORY_ORDER: readonly TagCategory[] = [
  "cuisine",
  "meal",
  "diet",
  "method",
  "other",
];

export const TAG_CATEGORY_LABELS: Record<TagCategory, string> = {
  cuisine: "Cuisine",
  meal: "Meal",
  diet: "Diet",
  method: "Method",
  other: "Dish type",
};

/**
 * The complete allowlist. Additions must be genuinely high-signal and should
 * not overlap an existing tag or an ingredient.
 */
export const CANONICAL_TAGS: Record<TagCategory, readonly string[]> = {
  cuisine: [
    "Italian",
    "Indian",
    "Danish",
    "Nordic",
    "Mexican",
    "Thai",
    "Chinese",
    "Japanese",
    "Korean",
    "French",
    "Greek",
    "Middle Eastern",
    "American",
    "Mediterranean",
    "Spanish",
    "Vietnamese",
  ],
  meal: [
    "Breakfast",
    "Brunch",
    "Lunch",
    "Dinner",
    "Dessert",
    "Snack",
    "Side",
    "Drink",
  ],
  diet: [
    "Vegetarian",
    "Vegan",
    "Gluten-free",
    "Dairy-free",
    "High-protein",
    "Low-carb",
  ],
  method: [
    "One-pot",
    "Sheet-pan",
    "Air fryer",
    "Slow cooker",
    "Grilling",
    "Baking",
    "No-cook",
    "Stir-fry",
    "Roasting",
  ],
  other: [
    "Pasta",
    "Soup",
    "Salad",
    "Curry",
    "Stew",
    "Casserole",
    "Sandwich",
    "Pizza",
    "Rice",
    "Noodles",
    "Bread",
    "Sauce",
    "Seafood",
  ],
};

/** Lowercase, trim, and make hyphens/spaces and punctuation equivalent. */
function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[‐‑‒–—_/-]+/g, " ")
    .replace(/[.,;:!?()[\]{}'"“”‘’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Simple singular/plural variants. English kitchen tags are regular enough
 * that stripping or adding a trailing "s" covers the useful cases.
 */
function nameVariants(name: string): string[] {
  const key = normalizeKey(name);
  if (!key) return [];
  const variants = new Set<string>([key]);
  if (key.endsWith("s") && key.length > 3) {
    variants.add(key.slice(0, -1));
  } else {
    variants.add(`${key}s`);
  }
  return [...variants];
}

/**
 * English and Danish aliases. Keys are normalized with `normalizeKey` before
 * lookup, so a hyphen, space, underscore or punctuation difference does not
 * matter.
 */
const ALIAS_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  // Cuisine
  ["italiensk", "Italian"],
  ["indisk", "Indian"],
  ["dansk", "Danish"],
  ["nordisk", "Nordic"],
  ["skandinavisk", "Nordic"],
  ["scandinavian", "Nordic"],
  ["mexicansk", "Mexican"],
  ["thailandsk", "Thai"],
  ["kinesisk", "Chinese"],
  ["japansk", "Japanese"],
  ["koreansk", "Korean"],
  ["fransk", "French"],
  ["græsk", "Greek"],
  ["mellemøstlig", "Middle Eastern"],
  ["mellemøsten", "Middle Eastern"],
  ["amerikansk", "American"],
  ["middelhavs", "Mediterranean"],
  ["spansk", "Spanish"],
  ["vietnamesisk", "Vietnamese"],

  // Meal
  ["morgenmad", "Breakfast"],
  ["frokost", "Lunch"],
  ["aftensmad", "Dinner"],
  ["middag", "Dinner"],
  ["tilbehør", "Side"],
  ["side dish", "Side"],
  ["drik", "Drink"],
  ["drikkevarer", "Drink"],

  // Diet
  ["vegetarisk", "Vegetarian"],
  ["veggie", "Vegetarian"],
  ["vegansk", "Vegan"],
  ["glutenfri", "Gluten-free"],
  ["glutenfree", "Gluten-free"],
  ["laktosefri", "Dairy-free"],
  ["mælkefri", "Dairy-free"],
  ["dairyfree", "Dairy-free"],
  ["lactose free", "Dairy-free"],
  ["proteinrig", "High-protein"],
  ["protein rich", "High-protein"],
  ["high protein", "High-protein"],
  ["lavkulhydrat", "Low-carb"],
  ["low carb", "Low-carb"],
  ["keto", "Low-carb"],

  // Method
  ["one pan", "One-pot"],
  ["one-pan", "One-pot"],
  ["onepot", "One-pot"],
  ["en pot", "One-pot"],
  ["en-pots", "One-pot"],
  ["instant pot", "One-pot"],
  ["pressure cooker", "One-pot"],
  ["sheet pan", "Sheet-pan"],
  ["sheetpan", "Sheet-pan"],
  ["traybake", "Sheet-pan"],
  ["tray bake", "Sheet-pan"],
  ["bageplade", "Sheet-pan"],
  ["airfryer", "Air fryer"],
  ["air fryer", "Air fryer"],
  ["luftfryser", "Air fryer"],
  ["slowcooker", "Slow cooker"],
  ["slow cooker", "Slow cooker"],
  ["crockpot", "Slow cooker"],
  ["crock pot", "Slow cooker"],
  ["grill", "Grilling"],
  ["grillet", "Grilling"],
  ["barbecue", "Grilling"],
  ["bbq", "Grilling"],
  ["bake", "Baking"],
  ["baked", "Baking"],
  ["bagning", "Baking"],
  ["bagt", "Baking"],
  ["bage", "Baking"],
  ["no cook", "No-cook"],
  ["nocook", "No-cook"],
  ["raw", "No-cook"],
  ["ingen tilberedning", "No-cook"],
  ["stir fry", "Stir-fry"],
  ["stirfry", "Stir-fry"],
  ["wok", "Stir-fry"],
  ["roast", "Roasting"],
  ["roasted", "Roasting"],
  ["ristning", "Roasting"],
  ["ovnstegt", "Roasting"],

  // Dish type
  ["suppe", "Soup"],
  ["salat", "Salad"],
  ["karry", "Curry"],
  ["curries", "Curry"],
  ["gryderet", "Stew"],
  ["ris", "Rice"],
  ["noodle", "Noodles"],
  ["brød", "Bread"],
  ["sovs", "Sauce"],
  ["skaldyr", "Seafood"],
];

const CANONICAL_BY_NAME = new Map<string, CanonicalTag>();
const LOOKUP = new Map<string, CanonicalTag>();

for (const category of TAG_CATEGORY_ORDER) {
  for (const name of CANONICAL_TAGS[category]) {
    const tag: CanonicalTag = { name, category };
    CANONICAL_BY_NAME.set(name.toLowerCase(), tag);
    for (const key of nameVariants(name)) {
      if (!LOOKUP.has(key)) LOOKUP.set(key, tag);
    }
  }
}

for (const [alias, canonicalName] of ALIAS_ENTRIES) {
  const tag = CANONICAL_BY_NAME.get(canonicalName.toLowerCase());
  if (!tag) continue;
  LOOKUP.set(normalizeKey(alias), tag);
}

function extractName(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "name" in value) {
    const name = (value as { name?: unknown }).name;
    return typeof name === "string" ? name : null;
  }
  return null;
}

/**
 * Returns the controlled tag for any known alias, or null when the input is an
 * ingredient, difficulty, season, mood word or anything else outside the
 * vocabulary.
 */
export function canonicalizeTag(value: unknown): CanonicalTag | null {
  const raw = extractName(value);
  if (!raw) return null;
  const tag = LOOKUP.get(normalizeKey(raw));
  return tag ? { ...tag } : null;
}

/**
 * Canonicalizes, case-insensitively dedupes, orders by category priority
 * (cuisine → meal → diet → method → dish type) and caps the result.
 */
export function normalizeTagList(
  value: unknown,
  { max = MAX_RECIPE_TAGS }: { max?: number } = {},
): CanonicalTag[] {
  if (!Array.isArray(value)) return [];

  const found: CanonicalTag[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    const tag = canonicalizeTag(entry);
    if (!tag) continue;
    const key = tag.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(tag);
  }

  found.sort(
    (a, b) =>
      TAG_CATEGORY_ORDER.indexOf(a.category) -
      TAG_CATEGORY_ORDER.indexOf(b.category),
  );

  return found.slice(0, Math.max(0, max));
}

/** Tags for cards: at most three, in category order. */
export function selectDisplayTags(
  value: unknown,
  max = MAX_DISPLAY_TAGS,
): CanonicalTag[] {
  return normalizeTagList(value, { max });
}

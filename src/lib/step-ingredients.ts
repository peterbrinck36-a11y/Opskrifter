/**
 * Deterministic matching of ingredient names inside instruction steps.
 *
 * Longest aliases win, matches never overlap, and generic descriptors
 * ("boneless", "fresh", …) are stripped so "chicken thighs" matches
 * "boneless, skinless chicken thighs".
 */

export interface MentionableIngredient {
  item: string;
}

export interface IngredientMention {
  ingredientIndex: number;
  start: number;
  end: number;
  /** The exact substring found in the step text. */
  text: string;
}

const DESCRIPTOR_WORDS = new Set([
  "a",
  "about",
  "and",
  "baby",
  "boneless",
  "canned",
  "chopped",
  "coarse",
  "cold",
  "cooked",
  "diced",
  "dried",
  "extra",
  "extra-virgin",
  "fine",
  "finely",
  "fresh",
  "freshly",
  "frozen",
  "grated",
  "ground",
  "halved",
  "large",
  "lean",
  "medium",
  "minced",
  "of",
  "organic",
  "peeled",
  "plain",
  "raw",
  "ripe",
  "room",
  "roughly",
  "salted",
  "sea",
  "skinless",
  "small",
  "sodium",
  "softened",
  "strips",
  "thick",
  "thin",
  "thinly",
  "toasted",
  "unsalted",
  "virgin",
  "whole",
]);

const STOPWORDS = new Set([
  "and",
  "the",
  "with",
  "for",
  "from",
  "into",
  "over",
  "under",
  "until",
  "then",
  "plus",
  "more",
  "some",
  "your",
]);

function singularize(word: string): string {
  if (word.endsWith("ies") && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith("oes") && word.length > 4) return word.slice(0, -2);
  if (/(ches|shes|sses|xes|zes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss") && word.length > 3) return word.slice(0, -1);
  return word;
}

function pluralize(word: string): string {
  if (word.endsWith("y") && word.length > 3) return `${word.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  return `${word}s`;
}

function cleanItem(item: string): string {
  return item
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function aliasesFor(item: string): string[] {
  const cleaned = cleanItem(item);
  if (!cleaned) return [];

  const aliases = new Set<string>();
  const add = (value: string) => {
    const trimmed = value.trim();
    if (trimmed.length >= 3 && !STOPWORDS.has(trimmed)) aliases.add(trimmed);
  };

  add(cleaned);

  for (const part of cleaned.split(",")) add(part);

  const words = cleaned.split(" ").filter((word) => !DESCRIPTOR_WORDS.has(word));
  add(words.join(" "));
  for (let size = 1; size <= 3; size += 1) {
    if (words.length > size) add(words.slice(-size).join(" "));
  }

  for (const alias of Array.from(aliases)) {
    add(singularize(alias));
    add(pluralize(alias));
  }

  return Array.from(aliases).sort((a, b) => b.length - a.length);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Find non-overlapping ingredient mentions in a step.
 * Results are sorted by position in the text.
 */
export function findIngredientMentions(
  text: string,
  ingredients: readonly MentionableIngredient[],
): IngredientMention[] {
  if (!text || ingredients.length === 0) return [];

  const candidates: Array<{ alias: string; ingredientIndex: number }> = [];
  ingredients.forEach((ingredient, ingredientIndex) => {
    for (const alias of aliasesFor(ingredient.item)) {
      candidates.push({ alias, ingredientIndex });
    }
  });

  candidates.sort((a, b) => b.alias.length - a.alias.length);

  const occupied = new Uint8Array(text.length);
  const mentions: IngredientMention[] = [];

  for (const candidate of candidates) {
    const pattern = new RegExp(`\\b${escapeRegExp(candidate.alias)}\\b`, "gi");
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      let free = true;
      for (let index = start; index < end; index += 1) {
        if (occupied[index]) {
          free = false;
          break;
        }
      }
      if (!free) continue;

      occupied.fill(1, start, end);
      mentions.push({
        ingredientIndex: candidate.ingredientIndex,
        start,
        end,
        text: match[0],
      });
    }
  }

  return mentions.sort((a, b) => a.start - b.start);
}

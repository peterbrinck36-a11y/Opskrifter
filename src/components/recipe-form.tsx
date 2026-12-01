"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Save, Timer, Trash2, X } from "lucide-react";

import {
  buttonStyles,
  chipClass,
  eyebrowClass,
  hintClass,
  inputClass,
  labelClass,
  panelClass,
  selectClass,
} from "@/components/ui/styles";
import { cn } from "@/lib/format";
import {
  DIFFICULTIES,
  SOURCE_TYPES,
  TAG_CATEGORIES,
  type Difficulty,
  type NutritionSource,
  type SourceType,
  type TagCategory,
} from "@/lib/schemas/recipe";
import {
  emptyIngredient,
  emptyStep,
  newRowKey,
  type IngredientDraft,
  type RecipeFormInitial,
  type StepDraft,
} from "@/lib/recipe-form";
import { formatDuration, findTimers } from "@/lib/timers";

const UNIT_SUGGESTIONS = [
  "g",
  "kg",
  "ml",
  "dl",
  "l",
  "spsk",
  "tsk",
  "stk",
  "fed",
  "knivspids",
  "dåse",
  "skive",
  "kvist",
  "bundt",
  "håndfuld",
  "efter smag",
];

const TAG_CATEGORY_LABELS: Record<TagCategory, string> = {
  cuisine: "Cuisine",
  meal: "Meal",
  diet: "Diet",
  method: "Method",
  other: "Other",
};

function toNumberOrNull(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function textOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: {
      formErrors?: string[];
      fieldErrors?: Record<string, string[] | undefined>;
    };
  };
}

export function RecipeForm({
  initial,
  mode,
  importMeta,
}: {
  initial: RecipeFormInitial;
  mode: "create" | "edit" | "import";
  importMeta?: { imagePath?: string | null; imageThumbPath?: string | null };
}) {
  const router = useRouter();
  const [values, setValues] = useState({
    title: initial.title,
    description: initial.description,
    sourceType: initial.sourceType,
    sourceUrl: initial.sourceUrl,
    sourceName: initial.sourceName,
    videoUrl: initial.videoUrl,
    servings: initial.servings,
    servingLabel: initial.servingLabel,
    prepMinutes: initial.prepMinutes,
    cookMinutes: initial.cookMinutes,
    totalMinutes: initial.totalMinutes,
    cuisine: initial.cuisine,
    mealType: initial.mealType,
    difficulty: initial.difficulty,
    notes: initial.notes,
    rating: initial.rating,
    calories: initial.calories,
    proteinG: initial.proteinG,
    carbsG: initial.carbsG,
    fatG: initial.fatG,
    nutritionSource: initial.nutritionSource,
  });
  const [ingredients, setIngredients] = useState(initial.ingredients);
  const [steps, setSteps] = useState(initial.steps);
  const [tags, setTags] = useState(initial.tags);
  const [tagName, setTagName] = useState("");
  const [tagCategory, setTagCategory] = useState<TagCategory>("other");
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function setField<K extends keyof typeof values>(
    key: K,
    value: (typeof values)[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  function updateIngredient(index: number, patch: Partial<IngredientDraft>) {
    setIngredients((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    );
  }

  function updateStep(index: number, patch: Partial<StepDraft>) {
    setSteps((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    );
  }

  function addTag() {
    const name = tagName.trim();
    if (!name) return;
    if (
      tags.some((tag) => tag.name.toLowerCase() === name.toLowerCase())
    ) {
      setTagName("");
      return;
    }
    setTags((previous) => [
      ...previous,
      { key: newRowKey(), name, category: tagCategory },
    ]);
    setTagName("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIssues([]);

    const cleanedIngredients = ingredients
      .map((ingredient) => ({
        amountNumeric: toNumberOrNull(ingredient.amount),
        amountMax: toNumberOrNull(ingredient.amountMax),
        unit: textOrNull(ingredient.unit),
        item: ingredient.item.trim(),
        prepNote: textOrNull(ingredient.prepNote),
        groupName: textOrNull(ingredient.groupName),
        rawText: null,
        optional: ingredient.optional,
      }))
      .filter((ingredient) => ingredient.item.length > 0);

    const cleanedSteps = steps
      .map((step) => ({
        instruction: step.instruction.trim(),
        groupName: textOrNull(step.groupName),
        timerSeconds: null,
      }))
      .filter((step) => step.instruction.length > 0);

    const localIssues: string[] = [];
    if (!values.title.trim()) localIssues.push("Give the recipe a title.");
    if (cleanedIngredients.length === 0)
      localIssues.push("Add at least one ingredient with a name.");
    if (cleanedSteps.length === 0)
      localIssues.push("Add at least one step.");
    const servings = toNumberOrNull(values.servings);
    if (servings === null || servings <= 0)
      localIssues.push("Servings must be greater than zero.");

    for (const ingredient of cleanedIngredients) {
      if (
        ingredient.amountNumeric !== null &&
        ingredient.amountMax !== null &&
        ingredient.amountMax < ingredient.amountNumeric
      ) {
        localIssues.push(
          `The maximum amount for “${ingredient.item}” is lower than its minimum.`,
        );
      }
    }

    for (const url of [values.sourceUrl, values.videoUrl]) {
      if (url.trim()) {
        try {
          const parsed = new URL(url.trim());
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            localIssues.push("Links must start with http:// or https://.");
          }
        } catch {
          localIssues.push("Links must be valid http(s) URLs.");
        }
      }
    }

    if (localIssues.length > 0) {
      setIssues(localIssues);
      setError("Please fix the highlighted items before saving.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const hasMacros = [
      values.calories,
      values.proteinG,
      values.carbsG,
      values.fatG,
    ].some((value) => value.trim());

    const payload = {
      title: values.title.trim(),
      description: textOrNull(values.description),
      sourceType: values.sourceType,
      sourceUrl: textOrNull(values.sourceUrl),
      sourceName: textOrNull(values.sourceName),
      videoUrl: textOrNull(values.videoUrl),
      servings,
      servingLabel: values.servingLabel.trim() || "servings",
      prepMinutes: toNumberOrNull(values.prepMinutes),
      cookMinutes: toNumberOrNull(values.cookMinutes),
      totalMinutes: toNumberOrNull(values.totalMinutes),
      cuisine: textOrNull(values.cuisine),
      mealType: textOrNull(values.mealType),
      difficulty: values.difficulty || null,
      notes: textOrNull(values.notes),
      rating: toNumberOrNull(values.rating),
      calories: toNumberOrNull(values.calories),
      proteinG: toNumberOrNull(values.proteinG),
      carbsG: toNumberOrNull(values.carbsG),
      fatG: toNumberOrNull(values.fatG),
      nutritionSource: values.nutritionSource || (hasMacros ? "manual" : null),
      parentRecipeId: initial.parentRecipeId,
      tags: tags.map((tag) => ({
        name: tag.name,
        category: tag.category,
      })),
      ingredients: cleanedIngredients,
      steps: cleanedSteps,
    };

    setSaving(true);
    try {
      const endpoint =
        mode === "import"
          ? "/api/import/save"
          : mode === "edit" && initial.id
            ? `/api/recipes/${initial.id}`
            : "/api/recipes";
      const isImport = mode === "import";
      const response = await fetch(endpoint, {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          isImport
            ? {
                recipe: payload,
                imagePath: importMeta?.imagePath ?? null,
                imageThumbPath: importMeta?.imageThumbPath ?? null,
              }
            : payload,
        ),
      });

      const body = (await response.json().catch(() => null)) as
        | (ApiErrorBody & { id?: string })
        | null;

      if (!response.ok) {
        const fieldIssues = body?.error?.details?.fieldErrors
          ? Object.values(body.error.details.fieldErrors)
              .flat()
              .filter((message): message is string => Boolean(message))
          : [];
        const formIssues = body?.error?.details?.formErrors ?? [];
        setIssues([...new Set([...formIssues, ...fieldIssues])].slice(0, 8));
        setError(
          body?.error?.message ??
            "The recipe could not be saved. Please try again.",
        );
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const id = body?.id ?? initial.id;
      if (!id) {
        setError("The recipe saved, but the server did not return an id.");
        return;
      }
      router.push(`/recipes/${id}`);
      router.refresh();
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={
        mode === "import"
          ? "w-full pb-6"
          : "mx-auto w-full max-w-4xl px-4 pb-6 pt-8 sm:px-6 sm:pt-10 lg:px-8"
      }
      noValidate
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrowClass}>
            {mode === "edit"
              ? "Edit recipe"
              : mode === "import"
                ? "Import preview"
                : "New recipe"}
          </p>
          <h1 className="mt-2 text-4xl leading-tight text-ink sm:text-5xl">
            {mode === "edit"
              ? "Refine the details"
              : mode === "import"
                ? "Check what we found"
                : "Write it down"}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
            {mode === "import"
              ? "Fix anything that looks off, fill in the gaps, then save it to your vault. Ingredients are already normalized to Danish kitchen units."
              : "Everything here renders in the same clean recipe layout. Amounts stay structured, so scaling and unit conversion work automatically."}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={
              mode === "import"
                ? "/import"
                : mode === "edit" && initial.id
                  ? `/recipes/${initial.id}`
                  : "/"
            }
            className={buttonStyles("secondary")}
          >
            Cancel
          </Link>
          <button
            type="submit"
            className={buttonStyles("primary")}
            disabled={saving}
          >
            <Save className="size-4" aria-hidden="true" />
            {saving
              ? "Saving…"
              : mode === "import"
                ? "Save imported recipe"
                : "Save recipe"}
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-terracotta/30 bg-terracotta-soft/70 px-4 py-3 text-sm text-terracotta-deep"
        >
          <p className="font-semibold">{error}</p>
          {issues.length > 0 ? (
            <ul className="mt-2 list-inside list-disc space-y-1 text-[13px]">
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <section className={`${panelClass} mt-6 p-5 sm:p-6`}>
        <h2 className="font-display text-2xl text-ink">The basics</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="title" className={labelClass}>
              Title <span className="text-terracotta">*</span>
            </label>
            <input
              id="title"
              value={values.title}
              onChange={(event) => setField("title", event.target.value)}
              className={inputClass}
              placeholder="e.g. Creamy Tuscan chicken"
              maxLength={200}
              required
              autoFocus={mode !== "import"}
            />
          </div>

          <div>
            <label htmlFor="description" className={labelClass}>
              Short description
            </label>
            <textarea
              id="description"
              value={values.description}
              onChange={(event) => setField("description", event.target.value)}
              className={cn(inputClass, "min-h-20 py-2.5")}
              placeholder="What makes this one worth cooking?"
              maxLength={2000}
              rows={2}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="cuisine" className={labelClass}>
                Cuisine
              </label>
              <input
                id="cuisine"
                value={values.cuisine}
                onChange={(event) => setField("cuisine", event.target.value)}
                className={inputClass}
                placeholder="Italian"
                maxLength={80}
              />
            </div>
            <div>
              <label htmlFor="meal-type" className={labelClass}>
                Meal type
              </label>
              <input
                id="meal-type"
                value={values.mealType}
                onChange={(event) => setField("mealType", event.target.value)}
                className={inputClass}
                placeholder="Dinner"
                maxLength={80}
              />
            </div>
            <div>
              <label htmlFor="difficulty" className={labelClass}>
                Difficulty
              </label>
              <select
                id="difficulty"
                value={values.difficulty}
                onChange={(event) =>
                  setField("difficulty", event.target.value as Difficulty | "")
                }
                className={selectClass}
              >
                <option value="">Not set</option>
                {DIFFICULTIES.map((difficulty) => (
                  <option key={difficulty} value={difficulty}>
                    {difficulty[0].toUpperCase() + difficulty.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="servings" className={labelClass}>
                Servings
              </label>
              <input
                id="servings"
                type="text"
                inputMode="decimal"
                min="0.1"
                step="any"
                value={values.servings}
                onChange={(event) => setField("servings", event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="serving-label" className={labelClass}>
                Unit
              </label>
              <input
                id="serving-label"
                value={values.servingLabel}
                onChange={(event) =>
                  setField("servingLabel", event.target.value)
                }
                className={inputClass}
                placeholder="servings"
                maxLength={40}
              />
            </div>
            <div>
              <label htmlFor="prep-minutes" className={labelClass}>
                Prep (min)
              </label>
              <input
                id="prep-minutes"
                type="text"
                inputMode="decimal"
                min="0"
                step="1"
                value={values.prepMinutes}
                onChange={(event) =>
                  setField("prepMinutes", event.target.value)
                }
                className={inputClass}
                placeholder="10"
              />
            </div>
            <div>
              <label htmlFor="cook-minutes" className={labelClass}>
                Cook (min)
              </label>
              <input
                id="cook-minutes"
                type="text"
                inputMode="decimal"
                min="0"
                step="1"
                value={values.cookMinutes}
                onChange={(event) =>
                  setField("cookMinutes", event.target.value)
                }
                className={inputClass}
                placeholder="25"
              />
            </div>
          </div>
          <p className={hintClass}>
            Leave total time blank and it will be calculated from prep + cook.
          </p>
        </div>
      </section>

      <section className={`${panelClass} mt-5 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-ink">Ingredients</h2>
            <p className={hintClass}>
              Amounts are stored as numbers so ½×, 2×, and metric conversion stay
              exact.
            </p>
          </div>
          <span className="text-xs font-medium text-ink-faint">
            {ingredients.length}{" "}
            {ingredients.length === 1 ? "ingredient" : "ingredients"}
          </span>
        </div>

        <datalist id="unit-options">
          {UNIT_SUGGESTIONS.map((unit) => (
            <option key={unit} value={unit} />
          ))}
        </datalist>

        <div className="mt-4 space-y-3">
          {ingredients.map((ingredient, index) => (
            <div
              key={ingredient.key}
              className="rounded-2xl border border-line-soft bg-paper/60 p-3.5"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                  Ingredient {index + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setIngredients((previous) =>
                      previous.length === 1
                        ? previous
                        : previous.filter((_, rowIndex) => rowIndex !== index),
                    )
                  }
                  disabled={ingredients.length === 1}
                  className="grid size-8 place-items-center rounded-full text-ink-faint transition-colors hover:bg-terracotta-soft hover:text-terracotta-deep disabled:opacity-30"
                  aria-label={`Remove ingredient ${index + 1}`}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[5.5rem_5.5rem_7rem_minmax(0,1fr)]">
                <div>
                  <label
                    htmlFor={`ing-${index}-amount`}
                    className={labelClass}
                  >
                    Amount
                  </label>
                  <input
                    id={`ing-${index}-amount`}
                    type="text"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={ingredient.amount}
                    onChange={(event) =>
                      updateIngredient(index, { amount: event.target.value })
                    }
                    className={inputClass}
                    placeholder="250"
                  />
                </div>
                <div>
                  <label htmlFor={`ing-${index}-max`} className={labelClass}>
                    Up to
                  </label>
                  <input
                    id={`ing-${index}-max`}
                    type="text"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={ingredient.amountMax}
                    onChange={(event) =>
                      updateIngredient(index, { amountMax: event.target.value })
                    }
                    className={inputClass}
                    placeholder="—"
                  />
                </div>
                <div>
                  <label htmlFor={`ing-${index}-unit`} className={labelClass}>
                    Unit
                  </label>
                  <input
                    id={`ing-${index}-unit`}
                    value={ingredient.unit}
                    onChange={(event) =>
                      updateIngredient(index, { unit: event.target.value })
                    }
                    className={inputClass}
                    placeholder="g"
                    list="unit-options"
                    maxLength={40}
                    autoComplete="off"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor={`ing-${index}-item`} className={labelClass}>
                    Ingredient <span className="text-terracotta">*</span>
                  </label>
                  <input
                    id={`ing-${index}-item`}
                    value={ingredient.item}
                    onChange={(event) =>
                      updateIngredient(index, { item: event.target.value })
                    }
                    className={inputClass}
                    placeholder="chicken thighs"
                    maxLength={200}
                  />
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`ing-${index}-prep`} className={labelClass}>
                    Prep note
                  </label>
                  <input
                    id={`ing-${index}-prep`}
                    value={ingredient.prepNote}
                    onChange={(event) =>
                      updateIngredient(index, { prepNote: event.target.value })
                    }
                    className={inputClass}
                    placeholder="finely chopped"
                    maxLength={200}
                  />
                </div>
                <div>
                  <label htmlFor={`ing-${index}-group`} className={labelClass}>
                    Group
                  </label>
                  <input
                    id={`ing-${index}-group`}
                    value={ingredient.groupName}
                    onChange={(event) =>
                      updateIngredient(index, { groupName: event.target.value })
                    }
                    className={inputClass}
                    placeholder="For the sauce"
                    maxLength={80}
                  />
                </div>
              </div>

              <label className="mt-3 flex min-h-9 w-fit cursor-pointer items-center gap-2 text-xs font-medium text-ink-soft">
                <input
                  type="checkbox"
                  checked={ingredient.optional}
                  onChange={(event) =>
                    updateIngredient(index, { optional: event.target.checked })
                  }
                  className="size-4 rounded border-line text-forest accent-forest"
                />
                Optional ingredient
              </label>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            setIngredients((previous) => [...previous, emptyIngredient()])
          }
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm font-semibold text-forest transition-colors hover:border-forest/50 hover:bg-forest-soft/40"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add ingredient
        </button>
      </section>

      <section className={`${panelClass} mt-5 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-ink">Method</h2>
            <p className={hintClass}>
              Write naturally — timers like “simmer for 15 minutes” are detected
              automatically.
            </p>
          </div>
          <span className="text-xs font-medium text-ink-faint">
            {steps.length} {steps.length === 1 ? "step" : "steps"}
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {steps.map((step, index) => {
            const detected = findTimers(step.instruction);
            return (
              <div
                key={step.key}
                className="rounded-2xl border border-line-soft bg-paper/60 p-3.5"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-forest-soft font-display text-xs font-semibold text-forest">
                    {index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSteps((previous) =>
                        previous.length === 1
                          ? previous
                          : previous.filter((_, rowIndex) => rowIndex !== index),
                      )
                    }
                    disabled={steps.length === 1}
                    className="grid size-8 place-items-center rounded-full text-ink-faint transition-colors hover:bg-terracotta-soft hover:text-terracotta-deep disabled:opacity-30"
                    aria-label={`Remove step ${index + 1}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>

                <label htmlFor={`step-${index}-instruction`} className="sr-only">
                  Step {index + 1}
                </label>
                <textarea
                  id={`step-${index}-instruction`}
                  value={step.instruction}
                  onChange={(event) =>
                    updateStep(index, { instruction: event.target.value })
                  }
                  className={cn(inputClass, "min-h-24 py-2.5")}
                  placeholder="Sear the chicken until golden, about 6–7 minutes…"
                  maxLength={5000}
                  rows={3}
                />

                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  <input
                    value={step.groupName}
                    onChange={(event) =>
                      updateStep(index, { groupName: event.target.value })
                    }
                    className={cn(inputClass, "max-w-56 text-xs")}
                    placeholder="Optional group (e.g. Sauce)"
                    maxLength={80}
                    aria-label={`Step ${index + 1} group`}
                  />
                  {detected.length > 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-soft px-2.5 py-1 text-[11px] font-semibold text-forest">
                      <Timer className="size-3.5" aria-hidden="true" />
                      {detected.length} timer
                      {detected.length === 1 ? "" : "s"} detected:{" "}
                      {formatDuration(detected[0].seconds)}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setSteps((previous) => [...previous, emptyStep()])}
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm font-semibold text-forest transition-colors hover:border-forest/50 hover:bg-forest-soft/40"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add step
        </button>
      </section>

      <section className={`${panelClass} mt-5 p-5 sm:p-6`}>
        <h2 className="font-display text-2xl text-ink">Tags</h2>
        <p className={hintClass}>
          Tags power the library filters. Categories are for organisation only.
        </p>

        {tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span
                key={tag.key}
                className={cn(
                  chipClass,
                  "border-line bg-paper text-ink-soft",
                )}
              >
                {tag.name}
                <span className="text-[10px] uppercase tracking-wide text-ink-faint">
                  {TAG_CATEGORY_LABELS[tag.category]}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setTags((previous) =>
                      previous.filter((item) => item.key !== tag.key),
                    )
                  }
                  className="grid size-5 place-items-center rounded-full text-ink-faint hover:bg-paper-deep hover:text-ink"
                  aria-label={`Remove tag ${tag.name}`}
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
          <div>
            <label htmlFor="tag-name" className="sr-only">
              Tag name
            </label>
            <input
              id="tag-name"
              value={tagName}
              onChange={(event) => setTagName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addTag();
                }
              }}
              className={inputClass}
              placeholder="e.g. Vegetarian"
              maxLength={40}
            />
          </div>
          <div>
            <label htmlFor="tag-category" className="sr-only">
              Tag category
            </label>
            <select
              id="tag-category"
              value={tagCategory}
              onChange={(event) =>
                setTagCategory(event.target.value as TagCategory)
              }
              className={selectClass}
            >
              {TAG_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {TAG_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={addTag}
            disabled={!tagName.trim()}
            className={buttonStyles("secondary")}
          >
            <Plus className="size-4" aria-hidden="true" />
            Add tag
          </button>
        </div>
      </section>

      <section className={`${panelClass} mt-5 p-5 sm:p-6`}>
        <h2 className="font-display text-2xl text-ink">Kitchen notes</h2>
        <p className={hintClass}>
          Tweaks, substitutions, or what to remember next time.
        </p>
        <label htmlFor="notes" className="sr-only">
          Kitchen notes
        </label>
        <textarea
          id="notes"
          value={values.notes}
          onChange={(event) => setField("notes", event.target.value)}
          className={cn(inputClass, "mt-3 min-h-28 py-2.5")}
          placeholder="Next time: a little more lemon at the end."
          maxLength={10000}
          rows={4}
        />
      </section>

      <details className={`${panelClass} mt-5 p-5 sm:p-6`}>
        <summary className="cursor-pointer font-display text-2xl text-ink marker:text-terracotta">
          Source, rating & nutrition
          <span className="ml-2 font-sans text-xs font-normal text-ink-faint">
            optional
          </span>
        </summary>

        <div className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="source-type" className={labelClass}>
                Source type
              </label>
              <select
                id="source-type"
                value={values.sourceType}
                onChange={(event) =>
                  setField("sourceType", event.target.value as SourceType)
                }
                className={selectClass}
              >
                {SOURCE_TYPES.map((sourceType) => (
                  <option key={sourceType} value={sourceType}>
                    {sourceType}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="source-name" className={labelClass}>
                Source name
              </label>
              <input
                id="source-name"
                value={values.sourceName}
                onChange={(event) => setField("sourceName", event.target.value)}
                className={inputClass}
                placeholder="e.g. Smitten Kitchen"
                maxLength={200}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="source-url" className={labelClass}>
                Source URL
              </label>
              <input
                id="source-url"
                type="url"
                value={values.sourceUrl}
                onChange={(event) => setField("sourceUrl", event.target.value)}
                className={inputClass}
                placeholder="https://…"
                maxLength={2048}
              />
            </div>
            <div>
              <label htmlFor="video-url" className={labelClass}>
                Video URL
              </label>
              <input
                id="video-url"
                type="url"
                value={values.videoUrl}
                onChange={(event) => setField("videoUrl", event.target.value)}
                className={inputClass}
                placeholder="https://youtube.com/…"
                maxLength={2048}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="total-minutes" className={labelClass}>
                Total time (min)
              </label>
              <input
                id="total-minutes"
                type="text"
                inputMode="decimal"
                min="0"
                step="1"
                value={values.totalMinutes}
                onChange={(event) =>
                  setField("totalMinutes", event.target.value)
                }
                className={inputClass}
                placeholder="auto"
              />
            </div>
            <div>
              <label htmlFor="rating" className={labelClass}>
                Your rating
              </label>
              <select
                id="rating"
                value={values.rating}
                onChange={(event) => setField("rating", event.target.value)}
                className={selectClass}
              >
                <option value="">Not rated</option>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <option key={rating} value={rating}>
                    {"★".repeat(rating)} ({rating}/5)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="nutrition-source" className={labelClass}>
                Nutrition source
              </label>
              <select
                id="nutrition-source"
                value={values.nutritionSource}
                onChange={(event) =>
                  setField(
                    "nutritionSource",
                    event.target.value as NutritionSource | "",
                  )
                }
                className={selectClass}
              >
                <option value="">Not specified</option>
                <option value="manual">Manual</option>
                <option value="ai">AI-estimated</option>
              </select>
            </div>
          </div>

          <div>
            <p className={labelClass}>Per serving (optional)</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ["calories", "Calories", "kcal"],
                  ["proteinG", "Protein", "g"],
                  ["carbsG", "Carbs", "g"],
                  ["fatG", "Fat", "g"],
                ] as const
              ).map(([key, label, suffix]) => (
                <div key={key}>
                  <label htmlFor={key} className="sr-only">
                    {label} per serving
                  </label>
                  <div className="relative">
                    <input
                      id={key}
                      type="text"
                    inputMode="decimal"
                      min="0"
                      step="any"
                      value={values[key]}
                      onChange={(event) => setField(key, event.target.value)}
                      className={cn(inputClass, "pr-10")}
                      placeholder="0"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-medium text-ink-faint">
                      {suffix}
                    </span>
                  </div>
                  <p className="mt-1 text-center text-[10px] text-ink-faint">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </details>

      <div className="mt-7 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-faint">
          Saved recipes live only in your vault — never committed to GitHub.
        </p>
        <div className="flex gap-2.5">
          <Link
            href={mode === "edit" && initial.id ? `/recipes/${initial.id}` : "/"}
            className={buttonStyles("secondary")}
          >
            Cancel
          </Link>
          <button
            type="submit"
            className={buttonStyles("primary", "lg")}
            disabled={saving}
          >
            <Save className="size-4" aria-hidden="true" />
            {saving
              ? "Saving…"
              : mode === "import"
                ? "Save imported recipe"
                : "Save recipe"}
          </button>
        </div>
      </div>
    </form>
  );
}

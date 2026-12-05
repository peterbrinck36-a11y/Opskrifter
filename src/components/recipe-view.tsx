import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Flame,
  Sparkles,
  Star,
  Timer,
  Users,
} from "lucide-react";

import { DeleteRecipeButton } from "@/components/delete-recipe-button";
import { ModifyRecipeButton } from "@/components/modify-recipe-button";
import { RecipeImageEditor } from "@/components/recipe-image-editor";
import { RecipeInteractive } from "@/components/recipe-interactive";
import { RecipeNotesPanel } from "@/components/recipe-notes-panel";
import {
  buttonStyles,
  chipClass,
  chipIdleClass,
  eyebrowClass,
  panelClass,
} from "@/components/ui/styles";
import type { RecipeDetail } from "@/db/recipes";
import { cn, formatDateTime, formatMinutes, sourceTypeLabel } from "@/lib/format";
import { getTranslator } from "@/lib/i18n-server";
import { imageUrl } from "@/lib/images";
import { formatServings } from "@/lib/scaling";
import { MAX_RECIPE_TAGS, selectDisplayTags } from "@/lib/tags";

interface RecipeViewProps {
  recipe: RecipeDetail;
}

function formatMacro(value: number | null): string | null {
  if (value === null) return null;
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1))).replace(".", ",");
}

export async function RecipeView({ recipe }: RecipeViewProps) {
  const { locale, t } = await getTranslator();
  const image = imageUrl(recipe.imagePath ?? recipe.imageThumbPath);
  const totalTime = formatMinutes(recipe.totalMinutes, locale);
  const prepTime = formatMinutes(recipe.prepMinutes, locale);
  const cookTime = formatMinutes(recipe.cookMinutes, locale);
  const displayTags = selectDisplayTags(recipe.tags, MAX_RECIPE_TAGS);

  const macros = [
    { label: t("recipe.calories"), value: formatMacro(recipe.calories), unit: "kcal" },
    { label: t("recipe.protein"), value: formatMacro(recipe.proteinG), unit: "g" },
    { label: t("recipe.carbs"), value: formatMacro(recipe.carbsG), unit: "g" },
    { label: t("recipe.fat"), value: formatMacro(recipe.fatG), unit: "g" },
  ].filter((macro) => macro.value !== null);

  return (
    <article className="mx-auto w-full max-w-6xl px-4 pb-4 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("recipe.allRecipes")}
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-10">
        <div className="animate-rise">
          <div className="flex flex-wrap items-center gap-2">
            <span className={eyebrowClass}>
              {sourceTypeLabel(recipe.sourceType, locale)}
            </span>
            {recipe.cuisine ? (
              <>
                <span className="size-1 rounded-full bg-line" aria-hidden="true" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                  {recipe.cuisine}
                </span>
              </>
            ) : null}
            {recipe.mealType ? (
              <>
                <span className="size-1 rounded-full bg-line" aria-hidden="true" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                  {recipe.mealType}
                </span>
              </>
            ) : null}
          </div>

          <h1
            className="mt-4 text-4xl leading-[1.04] text-ink sm:text-5xl lg:text-[3.4rem]"
            data-testid="recipe-title"
          >
            {recipe.title}
          </h1>

          {recipe.description ? (
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
              {recipe.description}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-2 text-xs font-medium text-ink-soft">
            {prepTime ? (
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line-soft bg-paper-raised px-3 py-1.5">
                <Clock className="size-3.5 text-forest" aria-hidden="true" />
                {t("recipe.prep", { time: prepTime })}
              </span>
            ) : null}
            {cookTime ? (
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line-soft bg-paper-raised px-3 py-1.5">
                <Flame className="size-3.5 text-terracotta" aria-hidden="true" />
                {t("recipe.cook", { time: cookTime })}
              </span>
            ) : null}
            {totalTime ? (
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line-soft bg-paper-raised px-3 py-1.5">
                <Timer className="size-3.5 text-forest" aria-hidden="true" />
                {t("recipe.total", { time: totalTime })}
              </span>
            ) : null}
            <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line-soft bg-paper-raised px-3 py-1.5">
              <Users className="size-3.5 text-forest" aria-hidden="true" />
              {formatServings(recipe.servings, recipe.servingLabel)}
            </span>
            {recipe.rating ? (
              <span
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-soft bg-paper-raised px-3 py-1.5"
                aria-label={t("card.rated", { rating: recipe.rating })}
              >
                <span className="text-terracotta" aria-hidden="true">
                  <Star className="size-3.5" fill="currentColor" />
                </span>
                {recipe.rating}/5
              </span>
            ) : null}
          </div>

          {displayTags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {displayTags.map((tag) => (
                <Link
                  key={tag.name}
                  href={`/?tag=${encodeURIComponent(tag.name)}`}
                  className={cn(chipClass, chipIdleClass, "bg-paper-raised")}
                  data-testid="recipe-detail-tag"
                >
                  {tag.name}
                </Link>
              ))}
            </div>
          ) : null}

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link
              href={`/recipes/${recipe.id}/edit`}
              className={buttonStyles("primary")}
            >
              {t("recipe.edit")}
            </Link>
            <ModifyRecipeButton recipeId={recipe.id} recipeTitle={recipe.title} />
            <DeleteRecipeButton
              recipeId={recipe.id}
              recipeTitle={recipe.title}
            />
            <span className="ml-1 text-xs text-ink-faint">
              {t("recipe.saved", { date: formatDateTime(recipe.createdAt, locale) })}
            </span>
          </div>

          {recipe.parent || recipe.variants.length > 0 ? (
            <div
              className="mt-5 rounded-2xl border border-forest-soft bg-forest-soft/40 p-4"
              data-testid="variant-switcher"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-forest">
                {t("recipe.version")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {recipe.parent ? (
                  <Link
                    href={`/recipes/${recipe.parent.id}`}
                    className={cn(chipClass, chipIdleClass, "bg-paper-raised")}
                  >
                    {t("recipe.original")}
                  </Link>
                ) : (
                  <span
                    className={cn(
                      chipClass,
                      "border-forest bg-forest text-paper",
                    )}
                    aria-current="page"
                  >
                    {t("recipe.original")}
                  </span>
                )}
                {recipe.variants.map((variant) =>
                  variant.id === recipe.id ? (
                    <span
                      key={variant.id}
                      className={cn(chipClass, "border-forest bg-forest text-paper")}
                      aria-current="page"
                    >
                      {variant.label}
                    </span>
                  ) : (
                    <Link
                      key={variant.id}
                      href={`/recipes/${variant.id}`}
                      className={cn(chipClass, chipIdleClass, "bg-paper-raised text-forest")}
                    >
                      {variant.label}
                    </Link>
                  ),
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-line-soft bg-paper-deep shadow-card sm:aspect-[16/9] lg:mt-1 lg:aspect-[4/3]">
          <RecipeImageEditor
            recipeId={recipe.id}
            title={recipe.title}
            imageSrc={image}
          />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink/35 to-transparent dark:from-black/60" />
          {recipe.sourceUrl ? (
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="absolute bottom-4 left-4 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-paper-raised/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-sm backdrop-blur transition-colors hover:bg-paper-raised"
            >
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
              {t("recipe.viewOriginal")}
            </a>
          ) : null}
        </div>
      </div>

      <RecipeInteractive
        recipe={recipe}
        extras={
          <>
          {macros.length > 0 ? (
            <section
              className={cn(panelClass, "mt-4 p-5")}
              aria-labelledby="nutrition-heading"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id="nutrition-heading" className="font-display text-xl text-ink">
                  {t("recipe.nutrition")}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-terracotta-soft px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-terracotta-deep">
                  <Sparkles className="size-3" aria-hidden="true" />
                  {recipe.nutritionSource === "ai"
                    ? t("recipe.aiEstimated")
                    : t("recipe.manual")}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-ink-faint">
                {t("recipe.perServing")}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-2">
                {macros.map((macro) => (
                  <div
                    key={macro.label}
                    className="rounded-xl bg-paper-deep/60 px-3 py-2 text-center"
                  >
                    <dt className="text-[10px] font-medium uppercase tracking-wide text-ink-faint">
                      {macro.label}
                    </dt>
                    <dd className="mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums text-ink">
                      {macro.value}
                      <span className="ml-0.5 text-[10px] font-normal text-ink-faint">
                        {macro.unit}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          <RecipeNotesPanel
            recipeId={recipe.id}
            initialNotes={recipe.notes}
            initialRating={recipe.rating}
          />

          {recipe.sourceName || recipe.videoUrl ? (
            <section className={cn(panelClass, "mt-4 p-5")}>
              <h2 className="font-display text-xl text-ink">
                {t("recipe.source")}
              </h2>
              <div className="mt-2 space-y-1.5 text-sm text-ink-soft">
                {recipe.sourceName ? <p>{recipe.sourceName}</p> : null}
                {recipe.videoUrl ? (
                  <a
                    href={recipe.videoUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
                  >
                    {t("recipe.watchVideo")}
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </section>
          ) : null}
          </>
        }
      />
    </article>
  );
}

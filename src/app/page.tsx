import type { Metadata } from "next";
import Link from "next/link";
import { Search, Sparkles } from "lucide-react";

import { RecipeCard } from "@/components/recipe-card";
import {
  buttonStyles,
  chipActiveClass,
  chipClass,
  chipIdleClass,
  eyebrowClass,
  inputClass,
} from "@/components/ui/styles";
import { countRecipes, listRecipes, listTagFacets } from "@/db/recipes";
import { cn } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Library",
};

interface HomeProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function HomePage({ searchParams }: HomeProps) {
  const params = await searchParams;
  const q = firstValue(params.q).trim();
  const tag = firstValue(params.tag).trim();

  const [recipes, facets, totalRecipes] = [
    listRecipes({ q, tag }),
    listTagFacets(),
    countRecipes(),
  ];

  const hasFilters = Boolean(q || tag);
  const allTagCount = facets.length;

  return (
    <>
      <section className="relative overflow-hidden border-b border-line-soft">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-40 size-[26rem] rounded-full bg-forest-soft/80 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-48 left-1/3 size-[22rem] rounded-full bg-terracotta-soft/60 blur-3xl"
        />

        <div className="relative mx-auto w-full max-w-6xl px-4 pb-10 pt-12 sm:px-6 sm:pb-14 sm:pt-16 lg:px-8">
          <p className={eyebrowClass}>Your kitchen, organized</p>
          <h1 className="mt-3 max-w-2xl text-4xl leading-[1.03] text-ink sm:text-5xl lg:text-6xl">
            Recipes worth
            <br className="hidden sm:block" /> coming back to.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
            One calm home for every recipe — scraped from the web, photographed
            from a cookbook, or written down by hand.
          </p>

          <form
            action="/"
            method="get"
            role="search"
            className="mt-8 flex w-full max-w-xl items-stretch gap-2"
          >
            <label htmlFor="recipe-search" className="sr-only">
              Search recipes, ingredients, or tags
            </label>
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
                aria-hidden="true"
              />
              <input
                id="recipe-search"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Search recipes, ingredients, tags…"
                className={cn(inputClass, "min-h-12 pl-10")}
                data-testid="search-input"
                autoComplete="off"
              />
            </div>
            {tag ? <input type="hidden" name="tag" value={tag} /> : null}
            <button
              type="submit"
              className={cn(buttonStyles("primary", "lg"), "shrink-0 px-5")}
            >
              <span className="hidden sm:inline">Search</span>
              <Search className="size-4 sm:hidden" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Link href="/import" className={buttonStyles("secondary", "md")}>
              <Sparkles className="size-4" aria-hidden="true" />
              Import a recipe
            </Link>
            <Link href="/fridge" className={buttonStyles("secondary", "md")}>
              <Search className="size-4" aria-hidden="true" />
              Cook from my fridge
            </Link>
            <Link href="/recipes/new" className={buttonStyles("ghost", "md")}>
              Add by hand
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-ink-faint">
            <span>
              <span className="font-semibold text-ink">{totalRecipes}</span>{" "}
              {totalRecipes === 1 ? "recipe" : "recipes"}
            </span>
            <span className="hidden h-1 w-1 rounded-full bg-line sm:block" />
            <span>
              <span className="font-semibold text-ink">{allTagCount}</span>{" "}
              {allTagCount === 1 ? "tag" : "tags"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-forest">
              <Sparkles className="size-3.5" aria-hidden="true" />
              One layout for every recipe
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {facets.length > 0 ? (
          <div
            className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-3 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
            aria-label="Filter by tag"
            data-testid="tag-filters"
          >
            <Link
              href={q ? `/?q=${encodeURIComponent(q)}` : "/"}
              className={cn(
                chipClass,
                "shrink-0 snap-start",
                tag ? chipIdleClass : chipActiveClass,
              )}
              aria-current={tag ? undefined : "page"}
            >
              All
            </Link>
            {facets.map((facet) => (
              <Link
                key={`${facet.category}-${facet.name}`}
                href={`/?${new URLSearchParams({
                  ...(q ? { q } : {}),
                  tag: facet.name,
                }).toString()}`}
                className={cn(
                  chipClass,
                  "shrink-0 snap-start",
                  tag === facet.name ? chipActiveClass : chipIdleClass,
                )}
                aria-current={tag === facet.name ? "page" : undefined}
              >
                {facet.name}
                <span className="text-[10px] opacity-60">{facet.total}</span>
              </Link>
            ))}
          </div>
        ) : null}

        <div className="mb-6 mt-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-ink">
              {q
                ? `Results for “${q}”`
                : tag
                  ? tag
                  : hasFilters
                    ? "Filtered recipes"
                    : "The recipe box"}
            </h2>
            <p className="mt-1 text-sm text-ink-faint">
              {recipes.length === 1
                ? "1 recipe"
                : `${recipes.length} recipes`}
              {hasFilters ? " matching your filters" : " saved"}
            </p>
          </div>
          {hasFilters ? (
            <Link href="/" className="text-sm font-semibold text-forest underline-offset-4 hover:underline">
              Clear filters
            </Link>
          ) : null}
        </div>

        {recipes.length > 0 ? (
          <div
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="recipe-grid"
          >
            {recipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                className="animate-rise"
              />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-line bg-paper-raised/70 px-6 py-16 text-center sm:px-12">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-forest-soft text-forest">
              <Search className="size-6" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-2xl text-ink">
              {totalRecipes === 0 ? "Your recipe box is empty" : "No recipes found"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
              {totalRecipes === 0
                ? "Import a recipe from a link, a photo, or a video — or add your first one by hand."
                : "Try a different ingredient or clear the filters. Search looks at titles, descriptions, ingredients, and tags."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {hasFilters ? (
                <Link href="/" className={buttonStyles("secondary")}>
                  Clear filters
                </Link>
              ) : null}
              <Link href="/recipes/new" className={buttonStyles("primary")}>
                Add a recipe
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

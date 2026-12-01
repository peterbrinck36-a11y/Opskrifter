import Link from "next/link";
import { Clock, Users } from "lucide-react";

import type { RecipeSummary } from "@/db/recipes";
import { cn, formatMinutes, sourceTypeLabel, truncate } from "@/lib/format";
import { t, type Locale } from "@/lib/i18n";
import { imageUrl } from "@/lib/images";
import { formatServings } from "@/lib/scaling";

interface RecipeCardProps {
  recipe: RecipeSummary;
  locale?: Locale;
  className?: string;
}

export function RecipeArtwork({
  src,
  alt,
  className,
  loading = "lazy",
}: {
  src: string | null;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  if (src) {
    return (
      // Local /api/images route serves pre-sized WebP files; next/image adds a
      // second optimizer and cache layer we do not need for self-hosted assets.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading={loading}
        className={cn("h-full w-full object-cover", className)}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-full w-full items-center justify-center bg-[radial-gradient(120%_120%_at_20%_20%,var(--color-forest-soft),var(--color-paper-deep)_70%)]",
        className,
      )}
    >
      <span className="font-display text-5xl text-forest/50">
        {alt.slice(0, 1).toUpperCase()}
      </span>
    </div>
  );
}

export function RecipeCard({
  recipe,
  locale = "en",
  className,
}: RecipeCardProps) {
  const image = imageUrl(recipe.imageThumbPath ?? recipe.imagePath);
  const total = formatMinutes(recipe.totalMinutes, locale);

  return (
    <article
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-line-soft bg-paper-raised shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift",
        className,
      )}
      data-testid="recipe-card"
    >
      <Link
        href={`/recipes/${recipe.id}`}
        className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-paper-deep">
          <RecipeArtwork
            src={image}
            alt={recipe.title}
            className="transition duration-700 group-hover:scale-[1.04]"
          />
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
            <span className="rounded-full bg-ink/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-paper backdrop-blur">
              {sourceTypeLabel(recipe.sourceType, locale)}
            </span>
            {recipe.rating ? (
              <span
                className="rounded-full bg-paper-raised/90 px-2.5 py-1 text-[11px] font-semibold text-ink backdrop-blur"
                aria-label={t(locale, "card.rated", { rating: recipe.rating })}
              >
                ★ {recipe.rating}
              </span>
            ) : null}
          </div>
        </div>

        <div className="p-5">
          <h2 className="font-display text-[1.4rem] leading-snug text-ink">
            {recipe.title}
          </h2>
          {recipe.description ? (
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">
              {truncate(recipe.description, 150)}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-ink-faint">
            {total ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" aria-hidden="true" />
                {total}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5" aria-hidden="true" />
              {formatServings(recipe.servings, recipe.servingLabel)}
            </span>
          </div>

          {recipe.tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {recipe.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full bg-forest-soft/80 px-2.5 py-1 text-[11px] font-medium text-forest"
                >
                  {tag.name}
                </span>
              ))}
              {recipe.tags.length > 3 ? (
                <span className="rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-medium text-ink-faint">
                  +{recipe.tags.length - 3}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </Link>
    </article>
  );
}

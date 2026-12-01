"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";

import {
  buttonStyles,
  chipClass,
  eyebrowClass,
  inputClass,
  panelClass,
} from "@/components/ui/styles";
import type { FridgeSearchResponse } from "@/lib/fridge";
import { cn } from "@/lib/format";

const EXAMPLES = [
  "chicken thighs, spinach, cream",
  "eggs, chickpeas, canned tomatoes",
  "flour, butter, chocolate chips",
];

function errorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: { message?: unknown } }).error;
    if (error && typeof error.message === "string") return error.message;
  }
  return fallback;
}

function scoreTone(score: number): string {
  if (score >= 75) return "bg-forest text-paper";
  if (score >= 45) return "bg-terracotta-soft text-terracotta-deep";
  return "bg-paper-deep text-ink-soft";
}

export function FridgeSearch() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FridgeSearchResponse | null>(null);

  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    const ingredients = query.trim();
    if (ingredients.length < 2) {
      setError("Tell us at least one ingredient you have.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/fridge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          errorMessage(body, "The fridge search could not be completed."),
        );
      }
      setResult(body as FridgeSearchResponse);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The fridge search could not be completed.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <form onSubmit={search} className={cn(panelClass, "p-5 sm:p-6")}>
        <label htmlFor="fridge-query" className={eyebrowClass}>
          What do you have?
        </label>
        <textarea
          id="fridge-query"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setError(null);
          }}
          rows={3}
          maxLength={2000}
          placeholder="I have chicken thighs, spinach, and cream — what can I make?"
          className={cn(inputClass, "mt-2 min-h-24 resize-y py-3 text-base")}
          data-testid="fridge-query"
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setQuery(example)}
              className={cn(chipClass, "border-line bg-paper text-ink-soft hover:border-forest/40")}
            >
              {example}
            </button>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className={buttonStyles("primary", "lg")}
            data-testid="fridge-submit"
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="size-4" aria-hidden="true" />
            )}
            {loading ? "Looking through your recipes…" : "Find recipes"}
          </button>
          <span className="text-xs text-ink-faint">
            DeepSeek ranks saved recipes and shows what is missing.
          </span>
        </div>
        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-terracotta/30 bg-terracotta-soft/60 px-3 py-2 text-sm text-terracotta-deep"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        ) : null}
      </form>

      {result ? (
        <section className="mt-8" aria-live="polite" data-testid="fridge-results">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className={eyebrowClass}>From your recipe box</p>
              <h2 className="mt-1 font-display text-2xl text-ink">
                {result.results.length === 1
                  ? "1 recipe you can make"
                  : `${result.results.length} recipes you can make`}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-forest">
              <Sparkles className="size-3.5" aria-hidden="true" />
              AI-ranked match
            </span>
          </div>

          {result.summary ? (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
              {result.summary}
            </p>
          ) : null}

          {result.results.length > 0 ? (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {result.results.map((match) => (
                <Link
                  key={match.recipeId}
                  href={`/recipes/${match.recipeId}`}
                  className={cn(
                    panelClass,
                    "group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift",
                  )}
                  data-testid="fridge-result"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl leading-snug text-ink group-hover:text-forest">
                        {match.title}
                      </h3>
                      <p className="mt-1 text-xs text-ink-faint">
                        {match.servings} {match.servingLabel}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center rounded-full px-3 py-1.5 text-xs font-bold tabular-nums",
                        scoreTone(match.score),
                      )}
                    >
                      {match.score}% match
                    </span>
                  </div>

                  {match.matchedIngredients.length > 0 ? (
                    <div className="mt-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-forest">
                        You have
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {match.matchedIngredients.map((ingredient) => (
                          <span
                            key={ingredient}
                            className="inline-flex items-center gap-1 rounded-full bg-forest-soft px-2.5 py-1 text-xs font-medium text-forest"
                          >
                            <Check className="size-3" aria-hidden="true" />
                            {ingredient}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {match.missingIngredients.length > 0 ? (
                    <div className="mt-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-terracotta-deep">
                        You need
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {match.missingIngredients.map((ingredient) => (
                          <span
                            key={ingredient}
                            className="inline-flex items-center gap-1 rounded-full border border-terracotta/25 bg-terracotta-soft/50 px-2.5 py-1 text-xs font-medium text-terracotta-deep"
                          >
                            <Plus className="size-3" aria-hidden="true" />
                            {ingredient}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {match.reason ? (
                    <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                      {match.reason}
                    </p>
                  ) : null}

                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-forest">
                    Open recipe
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-line bg-paper-raised/70 px-5 py-10 text-center">
              <p className="font-display text-xl text-ink">No strong matches yet</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                Add another ingredient you have, or import a few more recipes to give the
                search more to work with.
              </p>
            </div>
          )}
        </section>
      ) : null}
    </>
  );
}

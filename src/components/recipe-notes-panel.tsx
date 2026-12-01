"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Star } from "lucide-react";

import {
  buttonStyles,
  chipClass,
  focusRing,
  panelClass,
} from "@/components/ui/styles";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/format";

interface RecipeNotesPanelProps {
  recipeId: string;
  initialNotes: string | null;
  initialRating: number | null;
}

export function RecipeNotesPanel({
  recipeId,
  initialNotes,
  initialRating,
}: RecipeNotesPanelProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [rating, setRating] = useState<number | null>(initialRating);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setStatus("idle");
    setError(null);
    try {
      const response = await fetch(`/api/recipes/${recipeId}/meta`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: notes.trim() ? notes.trim() : null,
          rating,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!response.ok) {
        throw new Error(body?.error?.message ?? t("notes.error"));
      }
      setStatus("saved");
      router.refresh();
    } catch (caught) {
      setStatus("error");
      setError(caught instanceof Error ? caught.message : t("notes.error"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className={cn(panelClass, "mt-4 p-5")}
      aria-labelledby="notes-heading"
      data-testid="personal-notes"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="notes-heading" className="font-display text-xl text-ink">
          {t("notes.title")}
        </h2>
        <div className="flex items-center gap-1" aria-label={t("notes.ratingLabel")}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating((current) => (current === value ? null : value))}
              aria-label={t("notes.rate", { value })}
              aria-pressed={rating === value}
              className={cn(
                "grid size-11 place-items-center rounded-full transition-colors",
                focusRing,
                rating !== null && value <= rating
                  ? "text-terracotta"
                  : "text-ink-faint hover:text-terracotta",
              )}
            >
              <Star
                className="size-5"
                fill={rating !== null && value <= rating ? "currentColor" : "none"}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>

      <label htmlFor="kitchen-notes" className="sr-only">
        {t("notes.label")}
      </label>
      <textarea
        id="kitchen-notes"
        value={notes}
        onChange={(event) => {
          setNotes(event.target.value);
          setStatus("idle");
        }}
        rows={4}
        maxLength={10_000}
        placeholder={t("notes.placeholder")}
        className={cn(
          "mt-3 min-h-28 w-full resize-y rounded-xl border border-line bg-paper px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-faint/70 transition focus:border-forest/50 focus:outline-none focus:ring-2 focus:ring-forest/15",
        )}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className={buttonStyles("secondary", "sm")}
        >
          {saving ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : status === "saved" ? (
            <Check className="size-3.5" aria-hidden="true" />
          ) : null}
          {saving
            ? t("notes.saving")
            : status === "saved"
              ? t("notes.saved")
              : t("notes.save")}
        </button>
        {rating ? (
          <span className={cn(chipClass, "border-line bg-paper text-ink-soft")}>
            {rating}/5
          </span>
        ) : (
          <span className="text-xs text-ink-faint">{t("notes.tapStar")}</span>
        )}
        {error ? (
          <span role="alert" className="text-xs font-medium text-terracotta-deep">
            {error}
          </span>
        ) : null}
      </div>
    </section>
  );
}

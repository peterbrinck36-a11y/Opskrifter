"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  Sparkles,
  UtensilsCrossed,
  X,
} from "lucide-react";

import {
  buttonStyles,
  chipClass,
  chipIdleClass,
  inputClass,
  labelClass,
} from "@/components/ui/styles";
import { useI18n } from "@/components/i18n-provider";
import type { TranslationKey } from "@/lib/i18n";
import type { RecipeDraft } from "@/lib/schemas/recipe";
import { cn } from "@/lib/format";

interface ModifyRecipeButtonProps {
  recipeId: string;
  recipeTitle: string;
}

interface Proposal {
  draft: RecipeDraft;
  changes: string[];
}

const EXAMPLES: TranslationKey[] = [
  "modify.exampleOne",
  "modify.exampleTwo",
  "modify.exampleThree",
  "modify.exampleFour",
];

function errorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: { message?: unknown } }).error;
    if (error && typeof error.message === "string") return error.message;
  }
  return fallback;
}

export function ModifyRecipeButton({
  recipeId,
  recipeTitle,
}: ModifyRecipeButtonProps) {
  const router = useRouter();
  const { t, tCount } = useI18n();
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [label, setLabel] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 30);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const openDialog = () => {
    setProposal(null);
    setError(null);
    setRequest("");
    setLabel("");
    setOpen(true);
  };

  const askAi = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = request.trim();
    if (trimmed.length < 3) {
      setError(t("modify.errorDescribe"));
      return;
    }
    setLoading(true);
    setError(null);
    setProposal(null);
    try {
      const response = await fetch(`/api/recipes/${recipeId}/ai-modify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(errorMessage(body, t("modify.errorFallback")));
      }
      const result = body as Proposal;
      setProposal(result);
      setLabel(trimmed.slice(0, 60));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : t("modify.errorFallback"),
      );
    } finally {
      setLoading(false);
    }
  };

  const saveVariant = async () => {
    if (!proposal) return;
    if (!label.trim()) {
      setError(t("modify.errorLabel"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/recipes/${recipeId}/variants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipe: proposal.draft,
          label: label.trim(),
          prompt: request.trim(),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(errorMessage(body, t("modify.errorSave")));
      }
      const id = (body as { id?: string }).id;
      if (!id) throw new Error(t("modify.errorSave"));
      setOpen(false);
      router.push(`/recipes/${id}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("modify.errorSave"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className={buttonStyles("secondary")}
        data-testid="modify-with-ai"
      >
        <Sparkles className="size-4" aria-hidden="true" />
        {t("modify.button")}
      </button>

      {open
        ? createPortal(
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/45 p-0 backdrop-blur-sm dark:bg-black/60 sm:items-center sm:p-6"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modify-title"
            className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line-soft bg-paper shadow-lift sm:rounded-3xl"
            data-testid="modify-dialog"
          >
            <div className="flex items-start justify-between gap-4 border-b border-line-soft px-5 py-4 sm:px-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-terracotta">
                  {t("modify.eyebrow")}
                </p>
                <h2 id="modify-title" className="mt-1 font-display text-2xl text-ink">
                  {t("modify.title", { title: recipeTitle })}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("modify.close")}
                className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {!proposal ? (
                <form onSubmit={askAi}>
                  <label htmlFor="ai-change-request" className={labelClass}>
                    {t("modify.requestLabel")}
                  </label>
                  <textarea
                    ref={textareaRef}
                    id="ai-change-request"
                    value={request}
                    onChange={(event) => {
                      setRequest(event.target.value);
                      setError(null);
                    }}
                    rows={3}
                    maxLength={1000}
                    placeholder={t("modify.requestPlaceholder")}
                    className={cn(inputClass, "min-h-24 resize-y py-3")}
                    data-testid="ai-change-request"
                  />
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {EXAMPLES.map((exampleKey) => {
                      const example = t(exampleKey);
                      return (
                        <button
                          key={exampleKey}
                          type="button"
                          onClick={() => setRequest(example)}
                          className={cn(chipClass, chipIdleClass)}
                        >
                          {example}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-ink-faint">
                    {t("modify.hint")}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={loading}
                      className={buttonStyles("primary")}
                    >
                      {loading ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="size-4" aria-hidden="true" />
                      )}
                      {loading ? t("modify.thinking") : t("modify.ask")}
                    </button>
                    <span className="text-xs text-ink-faint">
                      {t("modify.slow")}
                    </span>
                  </div>
                </form>
              ) : (
                <div data-testid="ai-proposal">
                  <div className="flex items-center gap-2 text-forest">
                    <CheckCircle2 className="size-5" aria-hidden="true" />
                    <p className="font-semibold">{t("modify.changes")}</p>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {proposal.changes.map((change, index) => (
                      <li
                        key={`${index}-${change}`}
                        className="flex gap-2 rounded-xl bg-forest-soft/50 px-3 py-2 text-sm leading-relaxed text-ink-soft"
                      >
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-forest" />
                        {change}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 rounded-2xl border border-line-soft bg-paper-raised p-4">
                    <p className="font-display text-xl text-ink">
                      {proposal.draft.title}
                    </p>
                    <p className="mt-1 text-xs text-ink-faint">
                      {tCount(
                        "form.ingredientCount",
                        proposal.draft.ingredients.length,
                      )}{" "}
                      ·{" "}
                      {tCount("form.stepCount", proposal.draft.steps.length)} ·{" "}
                      {proposal.draft.servings} {proposal.draft.servingLabel}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(proposal.draft.tags ?? []).slice(0, 8).map((tag) => (
                        <span
                          key={tag.name}
                          className={cn(chipClass, "border-line bg-paper text-ink-soft")}
                        >
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  <label htmlFor="variant-label" className={cn(labelClass, "mt-4")}>
                    {t("modify.variantName")}
                  </label>
                  <input
                    id="variant-label"
                    value={label}
                    onChange={(event) => setLabel(event.target.value)}
                    maxLength={80}
                    className={inputClass}
                    data-testid="variant-label"
                  />

                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={saveVariant}
                      disabled={saving}
                      className={buttonStyles("primary")}
                      data-testid="save-variant"
                    >
                      {saving ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <UtensilsCrossed className="size-4" aria-hidden="true" />
                      )}
                      {saving ? t("modify.saving") : t("modify.saveVariant")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProposal(null);
                        setError(null);
                      }}
                      className={buttonStyles("ghost")}
                    >
                      {t("modify.editRequest")}
                    </button>
                  </div>
                </div>
              )}

              {error ? (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-terracotta/30 bg-terracotta-soft/60 px-3 py-2 text-sm text-terracotta-deep"
                >
                  {error}
                </div>
              ) : null}
            </div>
          </div>
        </div>,
        document.body,
      )
        : null}
    </>
  );
}

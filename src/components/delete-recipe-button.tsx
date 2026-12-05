"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Trash2, X } from "lucide-react";

import { buttonStyles } from "@/components/ui/styles";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/format";

interface DeleteRecipeButtonProps {
  recipeId: string;
  recipeTitle: string;
}

export function DeleteRecipeButton({
  recipeId,
  recipeTitle,
}: DeleteRecipeButtonProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, busy]);

  async function handleDelete() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/recipes/${recipeId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        throw new Error(body?.error?.message ?? t("delete.error"));
      }
      setOpen(false);
      router.push("/");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("delete.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={cn(buttonStyles("secondary"), "text-terracotta-deep")}
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        {t("delete.button")}
      </button>

      {open
        ? createPortal(
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm dark:bg-black/60"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-recipe-title"
            className="w-full max-w-md animate-rise rounded-3xl border border-line-soft bg-paper-raised p-6 shadow-lift"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-terracotta">
                  {t("delete.eyebrow")}
                </p>
                <h2
                  id="delete-recipe-title"
                  className="mt-2 font-display text-2xl leading-snug text-ink"
                >
                  {t("delete.title", { title: recipeTitle })}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={busy}
                className="grid size-10 shrink-0 place-items-center rounded-full text-ink-faint transition-colors hover:bg-paper-deep hover:text-ink disabled:opacity-50"
                aria-label={t("delete.close")}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              {t("delete.body")}
            </p>

            {error ? (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-terracotta-soft px-3 py-2 text-sm text-terracotta-deep"
              >
                {error}
              </p>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                ref={cancelRef}
                type="button"
                className={buttonStyles("secondary")}
                onClick={() => setOpen(false)}
                disabled={busy}
              >
                {t("delete.keep")}
              </button>
              <button
                type="button"
                className={buttonStyles("danger")}
                onClick={handleDelete}
                disabled={busy}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                {busy ? t("delete.deleting") : t("delete.confirm")}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )
        : null}
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ImagePlus,
  Link2,
  Loader2,
  RotateCcw,
  Video,
} from "lucide-react";

import { RecipeForm } from "@/components/recipe-form";
import {
  buttonStyles,
  eyebrowClass,
  hintClass,
  inputClass,
  labelClass,
  panelClass,
} from "@/components/ui/styles";
import { cn } from "@/lib/format";
import { imageUrl } from "@/lib/images";
import { draftToFormInitial } from "@/lib/recipe-form";
import type { RecipeDraft } from "@/lib/schemas/recipe";
import type { ImportMeta } from "@/lib/import/url";

type ImportMode = "url" | "youtube" | "photo";

interface ImportResponse {
  draft: RecipeDraft;
  meta: ImportMeta;
  finalUrl?: string;
}

const TABS: Array<{
  id: ImportMode;
  label: string;
  icon: typeof Link2;
  hint: string;
}> = [
  {
    id: "url",
    label: "Recipe link",
    icon: Link2,
    hint: "A food blog or recipe site",
  },
  {
    id: "youtube",
    label: "YouTube",
    icon: Video,
    hint: "Captions or description",
  },
  {
    id: "photo",
    label: "Photo / cookbook",
    icon: Camera,
    hint: "A page, card, or screenshot",
  },
];

const METHOD_LABELS: Record<ImportMeta["method"], string> = {
  "json-ld": "Schema.org recipe data",
  "json-ld+ai": "Schema.org data, tidied by DeepSeek",
  "readability+ai": "Readability + DeepSeek",
  "youtube-captions": "YouTube captions + DeepSeek",
  "youtube-description": "YouTube description + DeepSeek",
  "photo-ocr": "Photo OCR + DeepSeek",
};

function detailsToIssues(details: unknown): string[] {
  if (!details || typeof details !== "object") return [];
  const record = details as {
    formErrors?: unknown;
    fieldErrors?: unknown;
    issues?: unknown;
  };
  const output: string[] = [];
  if (Array.isArray(record.formErrors)) {
    output.push(
      ...record.formErrors.filter(
        (item): item is string => typeof item === "string",
      ),
    );
  }
  if (record.fieldErrors && typeof record.fieldErrors === "object") {
    for (const value of Object.values(record.fieldErrors)) {
      if (Array.isArray(value)) {
        output.push(
          ...value.filter((item): item is string => typeof item === "string"),
        );
      }
    }
  }
  if (Array.isArray(record.issues)) {
    for (const issue of record.issues) {
      if (typeof issue === "string") output.push(issue);
      else if (issue && typeof issue === "object" && "message" in issue) {
        const message = (issue as { message?: unknown }).message;
        if (typeof message === "string") output.push(message);
      }
    }
  }
  return [...new Set(output)].slice(0, 6);
}

export function ImportWorkspace() {
  const [mode, setMode] = useState<ImportMode>("url");
  const [url, setUrl] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [resultKey, setResultKey] = useState(0);
  const previewUrlRef = useRef<string | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!result || !resultRef.current) return;
    resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [result]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  function choosePhoto(file: File | null) {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPhoto(file);
    if (file) {
      const next = URL.createObjectURL(file);
      previewUrlRef.current = next;
      setPhotoPreview(next);
    } else {
      setPhotoPreview(null);
    }
  }

  function switchMode(next: ImportMode) {
    setMode(next);
    setError(null);
    setIssues([]);
  }

  function resetImport() {
    setResult(null);
    setError(null);
    setIssues([]);
    setUrl("");
    choosePhoto(null);
  }

  async function handleImport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIssues([]);

    if (mode !== "photo" && !url.trim()) {
      setError(
        mode === "youtube"
          ? "Paste a YouTube video link first."
          : "Paste a recipe link first.",
      );
      return;
    }
    if (mode === "photo" && !photo) {
      setError("Choose a photo of the recipe first.");
      return;
    }
    if (photo && photo.size > 10 * 1024 * 1024) {
      setError("The photo is larger than 10 MB. Try a smaller image.");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response =
        mode === "photo"
          ? await fetch("/api/import/photo", {
              method: "POST",
              body: (() => {
                const data = new FormData();
                if (photo) data.append("image", photo);
                return data;
              })(),
            })
          : await fetch(`/api/import/${mode}`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ url: url.trim() }),
            });

      const body = (await response.json().catch(() => null)) as
        | (ImportResponse & {
            error?: { message?: string; details?: unknown };
          })
        | null;

      if (!response.ok) {
        setError(
          body?.error?.message ??
            "That recipe could not be imported. Please try again.",
        );
        setIssues(detailsToIssues(body?.error?.details));
        return;
      }
      if (!body?.draft || !body.meta) {
        setError("The importer returned an unexpected response.");
        return;
      }

      setResult(body);
      setResultKey((key) => key + 1);
    } catch {
      setError(
        "Could not reach the importer. Check the connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div
        ref={resultRef}
        className="mx-auto w-full max-w-4xl px-4 pt-8 sm:px-6 sm:pt-10 lg:px-8"
        data-testid="import-result"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className={eyebrowClass}>Import ready</p>
            <h1 className="mt-2 text-4xl leading-tight text-ink sm:text-5xl">
              Review and save
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
              This is already in your standard recipe shape. Adjust anything that
              looks off — the saved recipe will use the same layout as the rest of
              your vault.
            </p>
          </div>
          <button
            type="button"
            onClick={resetImport}
            className={buttonStyles("secondary")}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Import another
          </button>
        </div>

        <div className={cn(panelClass, "mt-6 overflow-hidden")}>
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
            {result.meta.imagePath ? (
              // eslint-disable-next-line @next/next/no-img-element -- locally archived WebP with known dimensions
              <img
                src={imageUrl(result.meta.imagePath) ?? undefined}
                alt=""
                width={160}
                height={120}
                className="h-28 w-full rounded-xl object-cover sm:w-40"
              />
            ) : (
              <div
                aria-hidden="true"
                className="grid h-28 w-full place-items-center rounded-xl bg-forest-soft text-forest sm:w-40"
              >
                <ImagePlus className="size-8" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-forest">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                {METHOD_LABELS[result.meta.method]}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {result.meta.sourceName
                  ? `Source: ${result.meta.sourceName}. `
                  : ""}
                Ingredients and steps were normalized to Danish kitchen units.
              </p>
              {result.finalUrl ? (
                <a
                  href={result.finalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 break-all text-xs font-medium text-forest underline decoration-forest/30 underline-offset-2 hover:decoration-forest"
                >
                  {result.finalUrl}
                </a>
              ) : null}
            </div>
          </div>
          {result.meta.warnings.length > 0 ? (
            <div className="border-t border-line-soft bg-paper-deep/40 px-4 py-3 sm:px-5">
              <ul className="space-y-1.5">
                {result.meta.warnings.map((warning) => (
                  <li
                    key={warning}
                    className="flex items-start gap-2 text-xs leading-relaxed text-ink-soft"
                  >
                    <AlertTriangle
                      className="mt-0.5 size-3.5 shrink-0 text-terracotta"
                      aria-hidden="true"
                    />
                    <span>{warning}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <RecipeForm
          key={resultKey}
          mode="import"
          initial={draftToFormInitial(result.draft)}
          importMeta={result.meta}
        />
      </div>
    );
  }

  const activeTab = TABS.find((tab) => tab.id === mode) ?? TABS[0];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-12 pt-10 sm:px-6 sm:pt-14 lg:px-8">
      <p className={eyebrowClass}>Bring one in</p>
      <h1 className="mt-3 text-4xl leading-[1.05] text-ink sm:text-5xl">
        Import a recipe
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
        Paste a link, drop in a YouTube video, or photograph a cookbook page. We
        pull out the ingredients and steps, convert everything to Danish kitchen
        units, and show you an editable preview before anything is saved.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-3" role="tablist" aria-label="Import source">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === mode;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="import-panel"
              onClick={() => switchMode(tab.id)}
              className={cn(
                "flex min-h-16 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-paper",
                active
                  ? "border-forest bg-forest text-paper shadow-sm"
                  : "border-line bg-paper-raised text-ink hover:border-forest/40 hover:bg-paper-deep/50",
              )}
              data-testid={`import-tab-${tab.id}`}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold">{tab.label}</span>
                <span
                  className={cn(
                    "block text-xs",
                    active ? "text-paper/75" : "text-ink-faint",
                  )}
                >
                  {tab.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <form
        id="import-panel"
        role="tabpanel"
        aria-label={activeTab.label}
        onSubmit={handleImport}
        className={cn(panelClass, "mt-5 p-5 sm:p-6")}
        noValidate
      >
        {mode === "photo" ? (
          <div>
            <label htmlFor="import-photo" className={labelClass}>
              Cookbook page, recipe card, or screenshot
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              <label
                htmlFor="import-photo"
                className={cn(
                  buttonStyles("secondary", "md"),
                  "cursor-pointer justify-center",
                )}
              >
                <Camera className="size-4" aria-hidden="true" />
                Choose a photo
              </label>
              <input
                id="import-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="sr-only"
                onChange={(event) =>
                  choosePhoto(event.target.files?.[0] ?? null)
                }
                data-testid="import-photo-input"
              />
              <p className={cn(hintClass, "min-w-0 break-all sm:mt-0")}>
                {photo
                  ? `${photo.name} · ${(photo.size / 1024 / 1024).toFixed(1)} MB`
                  : "JPEG, PNG, WebP, GIF, or AVIF · up to 10 MB"}
              </p>
            </div>
            {photoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
              <img
                src={photoPreview}
                alt="Selected recipe photo preview"
                className="mt-4 max-h-72 w-full rounded-xl border border-line object-contain"
              />
            ) : null}
          </div>
        ) : (
          <div>
            <label htmlFor="import-url" className={labelClass}>
              {mode === "youtube" ? "YouTube video link" : "Recipe link"}
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="import-url"
                type="url"
                inputMode="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder={
                  mode === "youtube"
                    ? "https://www.youtube.com/watch?v=…"
                    : "https://example.com/best-pasta-recipe"
                }
                className={cn(inputClass, "min-w-0 flex-1")}
                autoComplete="url"
                data-testid="import-url-input"
              />
              <button
                type="submit"
                className={cn(buttonStyles("primary", "lg"), "shrink-0")}
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight className="size-4" aria-hidden="true" />
                )}
                {loading
                  ? mode === "youtube"
                    ? "Reading video…"
                    : "Reading recipe…"
                  : mode === "youtube"
                    ? "Import video"
                    : "Import recipe"}
              </button>
            </div>
            <p className={cn(hintClass, "mt-2")}>
              {mode === "youtube"
                ? "We try captions first, then fall back to the video description. DeepSeek turns it into structured steps."
                : "We check the page's schema.org recipe data first, then fall back to readability + DeepSeek."}
            </p>
          </div>
        )}

        {mode === "photo" ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className={buttonStyles("primary", "lg")}
              disabled={loading || !photo}
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="size-4" aria-hidden="true" />
              )}
              {loading ? "Reading photo…" : "Extract recipe"}
            </button>
            <p className={hintClass}>
              Use a straight, well-lit photo for the best result.
            </p>
          </div>
        ) : null}

        {loading ? (
          <p
            className="mt-4 flex items-center gap-2 text-sm text-ink-soft"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="size-4 animate-spin text-forest" aria-hidden="true" />
            {mode === "photo"
              ? "DeepSeek is reading the page. This can take up to a minute…"
              : mode === "youtube"
                ? "Fetching the video and reading captions. This can take up to a minute…"
                : "Fetching and structuring the recipe. This can take up to a minute…"}
          </p>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-terracotta/30 bg-terracotta-soft/70 px-4 py-3 text-sm text-terracotta-deep"
            data-testid="import-error"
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
      </form>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: Link2,
            title: "Always editable",
            body: "Nothing is saved until you review the extracted recipe.",
          },
          {
            icon: ImagePlus,
            title: "Local images",
            body: "Hero images are archived on your server, so links can't break them.",
          },
          {
            icon: CheckCircle2,
            title: "One layout",
            body: "Imported recipes use the exact same page as hand-written ones.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-2xl border border-line-soft bg-paper/60 p-4">
              <Icon className="size-4 text-forest" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-ink">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                {item.body}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileText,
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
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { imageUrl } from "@/lib/images";
import { draftToFormInitial } from "@/lib/recipe-form";
import type { RecipeDraft } from "@/lib/schemas/recipe";
import type { ImportMeta } from "@/lib/import/url";

type ImportMode = "url" | "youtube" | "photo" | "pdf";

interface ImportResponse {
  draft: RecipeDraft;
  meta: ImportMeta;
  finalUrl?: string;
}

const TABS: Array<{
  id: ImportMode;
  labelKey: TranslationKey;
  icon: typeof Link2;
  hintKey: TranslationKey;
}> = [
  {
    id: "url",
    labelKey: "import.tabUrl",
    icon: Link2,
    hintKey: "import.tabUrlHint",
  },
  {
    id: "youtube",
    labelKey: "import.tabYoutube",
    icon: Video,
    hintKey: "import.tabYoutubeHint",
  },
  {
    id: "photo",
    labelKey: "import.tabPhoto",
    icon: Camera,
    hintKey: "import.tabPhotoHint",
  },
  {
    id: "pdf",
    labelKey: "import.tabPdf",
    icon: FileText,
    hintKey: "import.tabPdfHint",
  },
];

const METHOD_KEYS: Record<ImportMeta["method"], TranslationKey> = {
  "json-ld": "import.methodJsonLd",
  "json-ld+ai": "import.methodJsonLdAi",
  "readability+ai": "import.methodReadabilityAi",
  "youtube-captions": "import.methodYoutubeCaptions",
  "youtube-description": "import.methodYoutubeDescription",
  "photo-ocr": "import.methodPhotoOcr",
  "pdf-text": "import.methodPdfText",
  "pdf-ocr": "import.methodPdfOcr",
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
  const { t } = useI18n();
  const [mode, setMode] = useState<ImportMode>("url");
  const [url, setUrl] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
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

  function choosePdf(file: File | null) {
    setPdf(file);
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
    choosePdf(null);
  }

  async function handleImport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIssues([]);

    if (mode !== "photo" && mode !== "pdf" && !url.trim()) {
      setError(
        mode === "youtube"
          ? t("import.errorMissingYoutube")
          : t("import.errorMissingUrl"),
      );
      return;
    }
    if (mode === "photo" && !photo) {
      setError(t("import.errorMissingPhoto"));
      return;
    }
    if (mode === "photo" && photo && photo.size > 10 * 1024 * 1024) {
      setError(t("import.errorPhotoSize"));
      return;
    }
    if (mode === "pdf" && !pdf) {
      setError(t("import.errorMissingPdf"));
      return;
    }
    if (mode === "pdf" && pdf && pdf.size > 20 * 1024 * 1024) {
      setError(t("import.errorPdfSize"));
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
          : mode === "pdf"
            ? await fetch("/api/import/pdf", {
                method: "POST",
                body: (() => {
                  const data = new FormData();
                  if (pdf) data.append("file", pdf);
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
        setError(body?.error?.message ?? t("import.errorFallback"));
        setIssues(detailsToIssues(body?.error?.details));
        return;
      }
      if (!body?.draft || !body.meta) {
        setError(t("import.errorUnexpected"));
        return;
      }

      setResult(body);
      setResultKey((key) => key + 1);
    } catch {
      setError(t("import.errorNetwork"));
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
            <p className={eyebrowClass}>{t("import.readyEyebrow")}</p>
            <h1 className="mt-2 text-4xl leading-tight text-ink sm:text-5xl">
              {t("import.readyTitle")}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
              {t("import.readyBody")}
            </p>
          </div>
          <button
            type="button"
            onClick={resetImport}
            className={buttonStyles("secondary")}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            {t("import.importAnother")}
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
                {t(METHOD_KEYS[result.meta.method])}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {result.meta.sourceName
                  ? t("import.sourcePrefix", { name: result.meta.sourceName })
                  : ""}
                {t("import.normalized")}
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
      <p className={eyebrowClass}>{t("import.eyebrow")}</p>
      <h1 className="mt-3 text-4xl leading-[1.05] text-ink sm:text-5xl">
        {t("import.title")}
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
        {t("import.intro")}
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="tablist" aria-label={t("import.tablistLabel")}>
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
                <span className="block text-sm font-semibold">
                  {t(tab.labelKey)}
                </span>
                <span
                  className={cn(
                    "block text-xs",
                    active ? "text-paper/75" : "text-ink-faint",
                  )}
                >
                  {t(tab.hintKey)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <form
        id="import-panel"
        role="tabpanel"
        aria-label={t(activeTab.labelKey)}
        onSubmit={handleImport}
        className={cn(panelClass, "mt-5 p-5 sm:p-6")}
        noValidate
      >
        {mode === "photo" ? (
          <div>
            <label htmlFor="import-photo" className={labelClass}>
              {t("import.photoLabel")}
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
                {t("import.choosePhoto")}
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
                  : t("import.photoFormats")}
              </p>
            </div>
            {photoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
              <img
                src={photoPreview}
                alt={t("import.photoPreviewAlt")}
                className="mt-4 max-h-72 w-full rounded-xl border border-line object-contain"
              />
            ) : null}
          </div>
        ) : mode === "pdf" ? (
          <div>
            <label htmlFor="import-pdf" className={labelClass}>
              {t("import.pdfLabel")}
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              <label
                htmlFor="import-pdf"
                className={cn(
                  buttonStyles("secondary", "md"),
                  "cursor-pointer justify-center",
                )}
              >
                <FileText className="size-4" aria-hidden="true" />
                {t("import.choosePdf")}
              </label>
              <input
                id="import-pdf"
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                onChange={(event) =>
                  choosePdf(event.target.files?.[0] ?? null)
                }
                data-testid="import-pdf-input"
              />
              <p className={cn(hintClass, "min-w-0 break-all sm:mt-0")}>
                {pdf
                  ? `${pdf.name} · ${(pdf.size / 1024 / 1024).toFixed(1)} MB`
                  : t("import.pdfFormats")}
              </p>
            </div>
          </div>
        ) : (
          <div>
            <label htmlFor="import-url" className={labelClass}>
              {mode === "youtube"
                ? t("import.youtubeLinkLabel")
                : t("import.recipeLinkLabel")}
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
                    ? t("import.readingVideo")
                    : t("import.readingRecipe")
                  : mode === "youtube"
                    ? t("import.importVideo")
                    : t("import.importRecipe")}
              </button>
            </div>
            <p className={cn(hintClass, "mt-2")}>
              {mode === "youtube"
                ? t("import.youtubeHint")
                : t("import.urlHint")}
            </p>
          </div>
        )}

        {mode === "photo" || mode === "pdf" ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className={buttonStyles("primary", "lg")}
              disabled={loading || (mode === "photo" ? !photo : !pdf)}
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="size-4" aria-hidden="true" />
              )}
              {loading
                ? mode === "photo"
                  ? t("import.readingPhoto")
                  : t("import.readingPdf")
                : t("import.extract")}
            </button>
            <p className={hintClass}>
              {mode === "photo"
                ? t("import.photoHint")
                : t("import.pdfHint")}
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
              ? t("import.loadingPhoto")
              : mode === "pdf"
                ? t("import.loadingPdf")
                : mode === "youtube"
                  ? t("import.loadingYoutube")
                  : t("import.loadingUrl")}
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
            title: t("import.featureEditableTitle"),
            body: t("import.featureEditableBody"),
          },
          {
            icon: ImagePlus,
            title: t("import.featureImagesTitle"),
            body: t("import.featureImagesBody"),
          },
          {
            icon: CheckCircle2,
            title: t("import.featureLayoutTitle"),
            body: t("import.featureLayoutBody"),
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

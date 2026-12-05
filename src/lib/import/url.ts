import { isAiConfigured } from "@/lib/ai/client";
import { extractRecipeFromText, normalizeJsonLdWithAi } from "@/lib/ai/recipe";
import {
  extractJsonLdRecipe,
  findRecipeJsonLd,
  jsonLdToDraftInput,
} from "@/lib/import/jsonld";
import { extractReadablePage } from "@/lib/import/html";
import { archiveImageFromUrl, type ArchivedImage } from "@/lib/import/images";
import { normalizeDraft } from "@/lib/import/normalize";
import type { RecipeDraft } from "@/lib/schemas/recipe";
import { ImportError } from "./errors";
import { enrichDraftWithAi } from "./enrich-ai";
import { fetchImportPage } from "./page";

export type ImportMethod =
  | "json-ld"
  | "json-ld+ai"
  | "readability+ai"
  | "youtube-captions"
  | "youtube-description"
  | "photo-ocr"
  | "pdf-text"
  | "pdf-ocr";

export interface ImportMeta {
  method: ImportMethod;
  sourceName: string | null;
  imagePath: string | null;
  imageThumbPath: string | null;
  warnings: string[];
}

export interface UrlImportResult {
  draft: RecipeDraft;
  meta: ImportMeta;
  finalUrl: string;
}

function siteNameFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").slice(0, 200);
  } catch {
    return "Imported recipe";
  }
}

function safeSiteName(explicit: string | null | undefined, url: string): string {
  return (explicit?.trim() || siteNameFromUrl(url)).slice(0, 200);
}

async function archiveWithWarning(
  imageUrl: string | null,
  warnings: string[],
  imageFallback?: (imageUrl: string) => Promise<string | null>,
): Promise<ArchivedImage | null> {
  if (!imageUrl) return null;
  try {
    return await archiveImageFromUrl(imageUrl);
  } catch (directError) {
    if (imageFallback) {
      try {
        const fallbackUrl = await imageFallback(imageUrl);
        if (fallbackUrl) return await archiveImageFromUrl(fallbackUrl);
      } catch {
        // Keep the original error message below.
      }
    }
    warnings.push(
      directError instanceof Error
        ? `The recipe image could not be saved: ${directError.message}`
        : "The recipe image could not be saved.",
    );
    return null;
  }
}

export async function importRecipeFromUrl(input: string): Promise<UrlImportResult> {
  const page = await fetchImportPage(input);
  const meta = extractReadablePage(page.html, page.finalUrl);
  const jsonLdNode = findRecipeJsonLd(page.html);
  const warnings: string[] = [...page.warnings];

  if (jsonLdNode) {
    const extraction = extractJsonLdRecipe(jsonLdNode, page.finalUrl);
    if (extraction.ingredients.length === 0 && extraction.steps.length === 0) {
      throw new ImportError(
        "NO_RECIPE_FOUND",
        "The page has recipe metadata but no ingredients or steps.",
      );
    }

    const sourceName = safeSiteName(
      meta.siteName ?? extraction.siteName,
      page.finalUrl,
    );
    const fallbackTitle = extraction.title ?? meta.title;
    const baseInput = jsonLdToDraftInput({
      ...extraction,
      title: extraction.title ?? meta.title,
      description: extraction.description ?? meta.excerpt,
    });

    let draft: RecipeDraft;
    let method: ImportMethod = "json-ld";

    draft = normalizeDraft(baseInput, {
      sourceType: "url",
      sourceUrl: page.finalUrl,
      sourceName,
      fallbackTitle,
      nutritionSource: "manual",
    });

    if (isAiConfigured()) {
      try {
        draft = await normalizeJsonLdWithAi(extraction, {
          sourceType: "url",
          sourceUrl: page.finalUrl,
          sourceName,
          fallbackTitle,
          nutritionSource: extraction.calories ? "manual" : null,
        });
        method = "json-ld+ai";
      } catch (error) {
        warnings.push(
          error instanceof Error
            ? `AI normalization was skipped: ${error.message}`
            : "AI normalization was skipped.",
        );
      }
    }

    const enriched = await enrichDraftWithAi(draft);
    draft = enriched.draft;
    if (enriched.warning) warnings.push(enriched.warning);

    const image = await archiveWithWarning(
      extraction.imageUrl ?? meta.meta.imageUrl,
      warnings,
      page.imageFallback,
    );

    return {
      draft,
      finalUrl: page.finalUrl,
      meta: {
        method,
        sourceName,
        imagePath: image?.imagePath ?? null,
        imageThumbPath: image?.imageThumbPath ?? null,
        warnings,
      },
    };
  }

  if (meta.text.trim().length < 150) {
    throw new ImportError(
      "NO_RECIPE_FOUND",
      "No recipe content could be read from that page.",
    );
  }

  const extracted = await extractRecipeFromText(
    {
      title: meta.title,
      description: meta.excerpt,
      pageText: meta.text,
      siteName: meta.siteName,
      author: meta.byline,
    },
    {
      sourceType: "url",
      sourceUrl: page.finalUrl,
      sourceName: safeSiteName(meta.siteName, page.finalUrl),
      fallbackTitle: meta.title,
      nutritionSource: "ai",
    },
  );
  const enriched = await enrichDraftWithAi(extracted);
  if (enriched.warning) warnings.push(enriched.warning);
  const draft = enriched.draft;

  const image = await archiveWithWarning(meta.meta.imageUrl, warnings, page.imageFallback);

  return {
    draft,
    finalUrl: page.finalUrl,
    meta: {
      method: "readability+ai",
      sourceName: safeSiteName(meta.siteName, page.finalUrl),
      imagePath: image?.imagePath ?? null,
      imageThumbPath: image?.imageThumbPath ?? null,
      warnings,
    },
  };
}

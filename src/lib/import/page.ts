import {
  archivedImageUrl,
  fetchArchivedHtml,
  findArchivedImageUrl,
  formatSnapshotDate,
} from "./archive";
import { fetchHtmlWithBrowser } from "./browser";
import { ImportError, isImportError } from "./errors";
import { fetchHtml } from "./fetch";

export interface ImportedPage {
  html: string;
  finalUrl: string;
  warnings: string[];
  /**
   * Returns a usable URL for a recipe image when the original host also blocks
   * direct requests. Resolved lazily so working images cost no extra lookup.
   */
  imageFallback: (imageUrl: string) => Promise<string | null>;
}

/**
 * Fetches an import page in three steps: a fast direct request, a headless
 * browser for bot-protected sites, and finally the Wayback Machine.
 */
export async function fetchImportPage(url: string): Promise<ImportedPage> {
  try {
    const page = await fetchHtml(url);
    return {
      html: page.html,
      finalUrl: page.finalUrl,
      warnings: [],
      imageFallback: findArchivedImageUrl,
    };
  } catch (error) {
    if (!isImportError(error) || error.code !== "SITE_BLOCKED") throw error;

    try {
      const page = await fetchHtmlWithBrowser(url);
      return {
        html: page.html,
        finalUrl: page.finalUrl,
        warnings: [],
        imageFallback: findArchivedImageUrl,
      };
    } catch {
      // Fall through to the archive.
    }

    try {
      const page = await fetchArchivedHtml(url);
      return {
        html: page.html,
        finalUrl: page.finalUrl,
        warnings: [
          `The site blocked the direct request, so an archived copy from ${formatSnapshotDate(page.timestamp)} was used. Review it for changes.`,
        ],
        imageFallback: async (imageUrl) => archivedImageUrl(imageUrl, page.timestamp),
      };
    } catch {
      throw new ImportError(
        "SITE_BLOCKED",
        "That site blocks automated imports. Try saving the page as a PDF or using the photo tab.",
      );
    }
  }
}

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./fetch", () => ({ fetchHtml: vi.fn() }));
vi.mock("./browser", () => ({ fetchHtmlWithBrowser: vi.fn() }));
vi.mock("./archive", () => ({
  fetchArchivedHtml: vi.fn(),
  findArchivedImageUrl: vi.fn(),
  archivedImageUrl: vi.fn((url: string, timestamp: string) => `archived:${timestamp}:${url}`),
  formatSnapshotDate: vi.fn(() => "2026-07-16"),
}));

import { fetchHtml } from "./fetch";
import { fetchHtmlWithBrowser } from "./browser";
import { fetchArchivedHtml, findArchivedImageUrl } from "./archive";
import { ImportError } from "./errors";
import { fetchImportPage } from "./page";

const fetchHtmlMock = vi.mocked(fetchHtml);
const browserMock = vi.mocked(fetchHtmlWithBrowser);
const archiveMock = vi.mocked(fetchArchivedHtml);
const imageLookupMock = vi.mocked(findArchivedImageUrl);

const pageResult = {
  html: "<html>recipe</html>",
  finalUrl: "https://example.com/recipe",
  contentType: "text/html",
};

describe("fetchImportPage", () => {
  beforeEach(() => {
    fetchHtmlMock.mockReset();
    browserMock.mockReset();
    archiveMock.mockReset();
    imageLookupMock.mockReset();
  });

  it("uses the direct fetch when it works", async () => {
    fetchHtmlMock.mockResolvedValue(pageResult);

    const page = await fetchImportPage("https://example.com/recipe");

    expect(page.html).toBe("<html>recipe</html>");
    expect(page.finalUrl).toBe("https://example.com/recipe");
    expect(page.warnings).toEqual([]);
    expect(browserMock).not.toHaveBeenCalled();
    expect(archiveMock).not.toHaveBeenCalled();
  });

  it("retries in the browser when the site blocks the request", async () => {
    fetchHtmlMock.mockRejectedValue(new ImportError("SITE_BLOCKED", "blocked"));
    browserMock.mockResolvedValue({
      html: "<html>browser recipe</html>",
      finalUrl: "https://example.com/recipe",
      status: 200,
    });

    const page = await fetchImportPage("https://example.com/recipe");

    expect(page.html).toBe("<html>browser recipe</html>");
    expect(page.warnings).toEqual([]);
    expect(archiveMock).not.toHaveBeenCalled();
  });

  it("uses the archive when the browser cannot solve the block", async () => {
    fetchHtmlMock.mockRejectedValue(new ImportError("SITE_BLOCKED", "blocked"));
    browserMock.mockRejectedValue(new ImportError("SITE_BLOCKED", "still blocked"));
    archiveMock.mockResolvedValue({
      html: "<html>archived recipe</html>",
      finalUrl: "https://example.com/recipe",
      archiveUrl: "https://web.archive.org/web/20260716193543id_/https://example.com/recipe",
      timestamp: "20260716193543",
    });

    const page = await fetchImportPage("https://example.com/recipe");

    expect(page.html).toBe("<html>archived recipe</html>");
    expect(page.warnings[0]).toContain("archived copy from 2026-07-16");
    await expect(page.imageFallback("https://example.com/image.jpg")).resolves.toBe(
      "archived:20260716193543:https://example.com/image.jpg",
    );
  });

  it("returns an actionable error when every fallback fails", async () => {
    fetchHtmlMock.mockRejectedValue(new ImportError("SITE_BLOCKED", "blocked"));
    browserMock.mockRejectedValue(new ImportError("SITE_BLOCKED", "still blocked"));
    archiveMock.mockRejectedValue(new ImportError("FETCH_FAILED", "no snapshot"));

    await expect(fetchImportPage("https://example.com/recipe")).rejects.toMatchObject({
      code: "SITE_BLOCKED",
      message: expect.stringContaining("PDF"),
    });
  });

  it("does not fall back for unrelated errors", async () => {
    fetchHtmlMock.mockRejectedValue(new ImportError("NO_RECIPE_FOUND", "no recipe"));

    await expect(fetchImportPage("https://example.com/recipe")).rejects.toMatchObject({
      code: "NO_RECIPE_FOUND",
    });
    expect(browserMock).not.toHaveBeenCalled();
    expect(archiveMock).not.toHaveBeenCalled();
  });
});

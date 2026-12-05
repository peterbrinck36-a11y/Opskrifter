import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./fetch", () => ({
  safeFetch: vi.fn(),
  fetchHtml: vi.fn(),
}));

import { fetchHtml, safeFetch } from "./fetch";
import {
  archivedImageUrl,
  buildSnapshotUrl,
  fetchArchivedHtml,
  formatSnapshotDate,
  parseSnapshotPayload,
} from "./archive";

const safeFetchMock = vi.mocked(safeFetch);
const fetchHtmlMock = vi.mocked(fetchHtml);

function availability(payload: unknown) {
  return {
    buffer: Buffer.from(JSON.stringify(payload)),
    contentType: "application/json",
    finalUrl: "https://archive.org/wayback/available",
    status: 200,
  };
}

describe("parseSnapshotPayload", () => {
  it("accepts an available snapshot", () => {
    expect(
      parseSnapshotPayload(
        {
          archived_snapshots: {
            closest: { available: true, timestamp: "20260716193543" },
          },
        },
        "https://example.com/recipe#top",
      ),
    ).toEqual({
      timestamp: "20260716193543",
      url: "https://example.com/recipe",
    });
  });

  it("rejects missing, unavailable and malformed snapshots", () => {
    expect(parseSnapshotPayload({}, "https://example.com")).toBeNull();
    expect(
      parseSnapshotPayload(
        { archived_snapshots: { closest: { available: false } } },
        "https://example.com",
      ),
    ).toBeNull();
    expect(
      parseSnapshotPayload(
        { archived_snapshots: { closest: { available: true, timestamp: "now" } } },
        "https://example.com",
      ),
    ).toBeNull();
  });
});

describe("snapshot URL helpers", () => {
  it("builds raw snapshot and image URLs", () => {
    expect(buildSnapshotUrl("20260716193543", "https://example.com/recipe")).toBe(
      "https://web.archive.org/web/20260716193543id_/https://example.com/recipe",
    );
    expect(archivedImageUrl("https://example.com/image.jpg", "20260716193543")).toBe(
      "https://web.archive.org/web/20260716193543im_/https://example.com/image.jpg",
    );
    expect(formatSnapshotDate("20260716193543")).toBe("2026-07-16");
  });
});

describe("fetchArchivedHtml", () => {
  beforeEach(() => {
    safeFetchMock.mockReset();
    fetchHtmlMock.mockReset();
  });

  it("reads the raw snapshot and keeps the original page URL", async () => {
    safeFetchMock.mockResolvedValue(
      availability({
        archived_snapshots: {
          closest: { available: true, timestamp: "20260716193543" },
        },
      }),
    );
    fetchHtmlMock.mockResolvedValue({
      html: "<html>archived recipe</html>",
      finalUrl: "https://web.archive.org/web/20260716193543id_/https://example.com/recipe",
      contentType: "text/html",
    });

    const page = await fetchArchivedHtml("https://example.com/recipe");

    expect(fetchHtmlMock).toHaveBeenCalledWith(
      "https://web.archive.org/web/20260716193543id_/https://example.com/recipe",
    );
    expect(page).toEqual({
      html: "<html>archived recipe</html>",
      finalUrl: "https://example.com/recipe",
      archiveUrl:
        "https://web.archive.org/web/20260716193543id_/https://example.com/recipe",
      timestamp: "20260716193543",
    });
  });

  it("fails clearly when nothing is archived", async () => {
    safeFetchMock.mockResolvedValue(availability({ archived_snapshots: {} }));

    await expect(fetchArchivedHtml("https://example.com/recipe")).rejects.toThrow(
      "No archived copy",
    );
  });
});

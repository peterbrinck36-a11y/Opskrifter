import { describe, expect, it } from "vitest";

import {
  canonicalYoutubeUrl,
  collectTranscriptText,
  parseYoutubeId,
  transcriptPanelParams,
} from "./youtube";

describe("parseYoutubeId", () => {
  it("accepts the common YouTube URL shapes", () => {
    expect(parseYoutubeId("https://youtu.be/dQw4w9WgXcQ?t=10")).toBe("dQw4w9WgXcQ");
    expect(
      parseYoutubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=abc"),
    ).toBe("dQw4w9WgXcQ");
    expect(parseYoutubeId("https://www.youtube.com/shorts/abc123XYZ_-")).toBe(
      "abc123XYZ_-",
    );
    expect(parseYoutubeId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(parseYoutubeId("https://www.youtube.com/live/dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(parseYoutubeId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });

  it("rejects other hosts and malformed ids", () => {
    expect(parseYoutubeId("https://vimeo.com/12345")).toBeNull();
    expect(parseYoutubeId("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseYoutubeId("https://www.youtube.com/watch?v=too-short")).toBeNull();
    expect(parseYoutubeId("not a url")).toBeNull();
  });
});

describe("canonicalYoutubeUrl", () => {
  it("builds a watch URL", () => {
    expect(canonicalYoutubeUrl("dQw4w9WgXcQ")).toBe(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    );
  });
});

describe("transcriptPanelParams", () => {
  it("matches the params the watch page sends for a video id", () => {
    // Captured from youtube.com's own `get_panel` request for dQw4w9WgXcQ.
    expect(transcriptPanelParams("dQw4w9WgXcQ")).toBe("qgkPCgtkUXc0dzlXZ1hjURgE");
  });
});

describe("collectTranscriptText", () => {
  it("joins the transcript panel segments in order", () => {
    const payload = {
      responseContext: {},
      content: {
        sectionListRenderer: {
          contents: [
            {
              itemSectionRenderer: {
                contents: [
                  {
                    macroMarkersListItemRenderer: {
                      item: {
                        timelineItemViewModel: {
                          timestamp: "0:01",
                          contentItems: [
                            { transcriptSegmentViewModel: { simpleText: "First line" } },
                          ],
                        },
                      },
                    },
                  },
                  {
                    macroMarkersListItemRenderer: {
                      item: {
                        timelineItemViewModel: {
                          timestamp: "0:09",
                          contentItems: [
                            { transcriptSegmentViewModel: { simpleText: "  Second line  " } },
                            { transcriptSegmentViewModel: { simpleText: "   " } },
                          ],
                        },
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    };

    expect(collectTranscriptText(payload)).toBe("First line\nSecond line");
  });

  it("returns an empty string when the video has no transcript", () => {
    expect(collectTranscriptText({ responseContext: {}, trackingParams: "x" })).toBe("");
    expect(collectTranscriptText(null)).toBe("");
  });
});

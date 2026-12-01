import { describe, expect, it } from "vitest";

import { canonicalYoutubeUrl, parseYoutubeId } from "./youtube";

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

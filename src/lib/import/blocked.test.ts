import { describe, expect, it } from "vitest";

import { looksLikeBotChallenge, looksLikeChallengeTitle } from "./blocked";

describe("looksLikeBotChallenge", () => {
  it("treats 403 and 429 responses as blocked", () => {
    expect(looksLikeBotChallenge(403, "<html>Forbidden</html>")).toBe(true);
    expect(looksLikeBotChallenge(429, "")).toBe(true);
  });

  it("detects Cloudflare interstitials served with 200 or 503", () => {
    const challenge =
      "<html><head><title>Just a moment...</title></head><body><script src=\"/cdn-cgi/challenge-platform/x\"></script></body></html>";
    expect(looksLikeBotChallenge(200, challenge)).toBe(true);
    expect(looksLikeBotChallenge(503, challenge)).toBe(true);
  });

  it("detects other bot-protection markers", () => {
    expect(
      looksLikeBotChallenge(200, "<title>Attention Required! | Cloudflare</title>"),
    ).toBe(true);
    expect(looksLikeBotChallenge(200, "<p>Verifying you are human</p>")).toBe(true);
  });

  it("leaves normal pages alone", () => {
    const page =
      "<html><head><title>One pot pasta</title></head><body><h1>Opskrift</h1><p>Ingredienser og fremgangsmåde.</p></body></html>";
    expect(looksLikeBotChallenge(200, page)).toBe(false);
    expect(looksLikeBotChallenge(404, page)).toBe(false);
  });
});

describe("looksLikeChallengeTitle", () => {
  it("recognises challenge titles", () => {
    expect(looksLikeChallengeTitle("Just a moment...")).toBe(true);
    expect(looksLikeChallengeTitle("Checking your browser before accessing")).toBe(true);
    expect(looksLikeChallengeTitle("One pot pasta med chorizo")).toBe(false);
  });
});

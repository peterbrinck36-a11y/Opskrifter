import { describe, expect, it } from "vitest";

import { createSessionToken, verifySessionToken } from "./auth";

describe("shared-password sessions", () => {
  it("accepts a freshly signed token", async () => {
    const token = await createSessionToken("correct horse battery staple");
    await expect(
      verifySessionToken(token, "correct horse battery staple"),
    ).resolves.toBe(true);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await createSessionToken("secret-a");
    await expect(verifySessionToken(token, "secret-b")).resolves.toBe(false);
  });

  it("rejects a tampered signature", async () => {
    const token = await createSessionToken("secret");
    const [expiresAt, signature] = token.split(".");
    const tampered = `${expiresAt}.${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`;
    await expect(verifySessionToken(tampered, "secret")).resolves.toBe(false);
  });

  it("rejects an expired token", async () => {
    const token = await createSessionToken("secret", -1);
    await expect(verifySessionToken(token, "secret")).resolves.toBe(false);
  });

  it("rejects malformed tokens", async () => {
    await expect(verifySessionToken("", "secret")).resolves.toBe(false);
    await expect(verifySessionToken("not-a-token", "secret")).resolves.toBe(false);
    await expect(verifySessionToken("123.", "secret")).resolves.toBe(false);
  });
});

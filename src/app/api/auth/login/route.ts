import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeNext(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

function passwordMatches(candidate: string, expected: string): boolean {
  const candidateHash = createHash("sha256").update(candidate).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

function relativeRedirect(location: string, status = 303): NextResponse {
  return new NextResponse(null, { status, headers: { location } });
}

export async function POST(request: NextRequest) {
  const expectedPassword = process.env.APP_PASSWORD;
  if (!expectedPassword) {
    return relativeRedirect("/");
  }

  const form = await request.formData().catch(() => null);
  const password = form?.get("password");
  const next = safeNext(form?.get("next") ?? null);

  if (typeof password !== "string" || !passwordMatches(password, expectedPassword)) {
    const search = new URLSearchParams({ error: "1" });
    if (next !== "/") search.set("next", next);
    return relativeRedirect(`/login?${search.toString()}`);
  }

  const secret = process.env.SESSION_SECRET || expectedPassword;
  const token = await createSessionToken(secret, SESSION_TTL_SECONDS);
  const response = relativeRedirect(next);
  const secure =
    request.headers.get("x-forwarded-proto") === "https" ||
    new URL(request.url).protocol === "https:";

  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return response;
}

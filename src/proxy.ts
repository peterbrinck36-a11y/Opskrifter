import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

const PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/health",
  "/robots.txt",
  "/icon.svg",
  "/favicon.ico",
]);

export async function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname) || pathname.startsWith("/_next/")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = process.env.SESSION_SECRET || password;
  if (token && (await verifySessionToken(token, secret))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required.",
        },
      },
      { status: 401 },
    );
  }

  const nextPath = `${pathname}${request.nextUrl.search}`;
  const params = new URLSearchParams();
  if (nextPath && nextPath !== "/") params.set("next", nextPath);
  const location = params.size > 0 ? `/login?${params.toString()}` : "/login";

  // Next's proxy runtime requires an absolute Location. Behind a reverse proxy
  // the request URL is the internal container address, so prefer the headers
  // set by the proxy and fall back to the direct request origin.
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    request.nextUrl.protocol.replace(":", "");
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host") ||
    request.nextUrl.host;

  return NextResponse.redirect(new URL(location, `${proto}://${host}`), 307);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)",
  ],
};

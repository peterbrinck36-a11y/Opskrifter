import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { buttonStyles, inputClass, labelClass, panelClass } from "@/components/ui/styles";
import {
  SESSION_COOKIE,
  configuredSessionSecret,
  verifySessionToken,
} from "@/lib/auth";
import { getTranslator } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return {
    title: t("login.metaTitle"),
    robots: { index: false, follow: false },
  };
}

function safeNext(value: string | undefined): string {
  if (!value) return "/";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const password = process.env.APP_PASSWORD;
  if (!password) redirect("/");

  const { t } = await getTranslator();
  const params = await searchParams;
  const target = safeNext(params.next);

  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const secret = configuredSessionSecret();
  if (token && secret && (await verifySessionToken(token, secret))) {
    redirect(target);
  }

  return (
    <main id="main" className="mx-auto flex min-h-[70vh] w-full max-w-md items-center px-4 py-12 sm:px-6">
      <div className={`${panelClass} w-full p-6 sm:p-8`}>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-terracotta">
          {t("login.eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl">{t("login.title")}</h1>
        <p className="mt-3 text-sm leading-6 text-ink-soft">
          {t("login.intro")}
        </p>

        {params.error ? (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-terracotta/30 bg-terracotta-soft px-4 py-3 text-sm text-terracotta-deep"
          >
            {t("login.error")}
          </p>
        ) : null}

        <form action="/api/auth/login" method="post" className="mt-6 space-y-5">
          <input type="hidden" name="next" value={target} />
          <div>
            <label className={labelClass} htmlFor="password">
              {t("login.password")}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              required
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <button type="submit" className={`${buttonStyles("primary", "lg")} w-full`}>
            {t("login.submit")}
          </button>
        </form>

        <p className="mt-5 text-xs leading-5 text-ink-faint">
          {t("login.note")}
        </p>
      </div>
    </main>
  );
}

import Link from "next/link";

import { getTranslator } from "@/lib/i18n-server";

export async function SiteFooter() {
  const { t } = await getTranslator();

  return (
    <footer className="mt-20 border-t border-line-soft">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-ink-faint sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>
          <span className="font-display text-sm text-ink-soft">
            {t("app.name")}
          </span>{" "}
          {t("footer.tagline")}
        </p>
        <p className="flex items-center gap-2">
          <span>{t("footer.selfHosted")}</span>
          <span aria-hidden="true">·</span>
          <Link
            href="/api/health"
            className="underline-offset-2 hover:underline"
          >
            {t("footer.status")}
          </Link>
        </p>
      </div>
    </footer>
  );
}

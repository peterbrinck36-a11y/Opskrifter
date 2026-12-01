import Link from "next/link";

import { LocaleToggle } from "@/components/locale-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonStyles } from "@/components/ui/styles";
import { getTranslator } from "@/lib/i18n-server";
import { BookOpen, Lock } from "lucide-react";

export async function SiteHeader() {
  const { t } = await getTranslator();

  return (
    <header className="sticky top-0 z-40 border-b border-line-soft/80 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          aria-label={t("nav.home")}
        >
          <span className="grid size-10 place-items-center rounded-full bg-forest text-paper shadow-sm transition-transform group-hover:-rotate-6">
            <BookOpen className="size-5" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="hidden leading-tight sm:block">
            <span className="block font-display text-xl font-semibold tracking-tight text-ink">
              {t("app.name")}
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-faint">
              {t("app.tagline")}
            </span>
          </span>
        </Link>

        <nav
          className="flex items-center gap-1.5 sm:gap-2"
          aria-label={t("nav.main")}
        >
          <Link
            href="/"
            className="hidden min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink md:inline-flex"
          >
            {t("nav.library")}
          </Link>
          <Link
            href="/import"
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink"
          >
            {t("nav.import")}
          </Link>
          <Link
            href="/fridge"
            className="hidden min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink md:inline-flex"
          >
            {t("nav.fridge")}
          </Link>
          <ThemeToggle />
          <LocaleToggle />
          <Link
            href="/recipes/new"
            className={buttonStyles("primary", "md")}
          >
            <span className="text-lg leading-none" aria-hidden="true">
              +
            </span>
            <span className="whitespace-nowrap">{t("nav.newRecipe")}</span>
          </Link>
          {process.env.APP_PASSWORD ? (
            <form
              action="/api/auth/logout"
              method="post"
              className="hidden sm:block"
            >
              <button
                type="submit"
                className="grid size-11 place-items-center rounded-full text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                aria-label={t("nav.lock")}
                title={t("nav.lock")}
              >
                <Lock className="size-4" aria-hidden="true" />
              </button>
            </form>
          ) : null}
        </nav>
      </div>
    </header>
  );
}

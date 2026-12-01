"use client";

import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/format";
import { focusRing } from "@/components/ui/styles";

/**
 * Compact 44px EN/DA switch. The visible code is the current language; the
 * accessible label describes the action.
 */
export function LocaleToggle() {
  const { locale, setLocale, t } = useI18n();
  const nextLocale = locale === "en" ? "da" : "en";
  const label =
    nextLocale === "da" ? t("lang.switchTo") : t("lang.switchToEnglish");

  return (
    <button
      type="button"
      onClick={() => setLocale(nextLocale)}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-paper-raised text-[11px] font-bold uppercase tracking-wide text-ink-soft transition-colors hover:border-forest/40 hover:text-ink",
        focusRing,
      )}
      data-testid="locale-toggle"
      data-locale={locale}
    >
      {locale === "en" ? "EN" : "DA"}
    </button>
  );
}

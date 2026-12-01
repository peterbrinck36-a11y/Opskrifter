"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/format";
import { focusRing } from "@/components/ui/styles";
import {
  nextTheme,
  themeCookie,
  THEME_STORAGE_KEY,
  type Theme,
} from "@/lib/theme";

const THEME_COLORS: Record<Theme, string> = {
  light: "#f7f3ea",
  dark: "#141a17",
};

const THEME_EVENT = "opskrifter:theme";

function readTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => window.removeEventListener(THEME_EVENT, onStoreChange);
}

/**
 * Icon-only 44px toggle. The root layout already puts the server cookie value
 * on <html>; useSyncExternalStore keeps the icon in sync without an effect.
 */
export function ThemeToggle() {
  const { t } = useI18n();
  const theme = useSyncExternalStore(subscribe, readTheme, () => "light" as const);

  const dark = theme === "dark";
  const label = dark ? t("theme.toggleToLight") : t("theme.toggleToDark");

  const toggle = useCallback(() => {
    const next = nextTheme(readTheme());
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.style.colorScheme = next;
    document.cookie = themeCookie(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private browsing modes can disable storage.
    }
    const metas = document.querySelectorAll<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    metas.forEach((meta) => {
      meta.removeAttribute("media");
      meta.content = THEME_COLORS[next];
    });
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink",
        focusRing,
      )}
      data-testid="theme-toggle"
      data-theme-state={theme}
    >
      {dark ? (
        <Sun className="size-4" aria-hidden="true" />
      ) : (
        <Moon className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}

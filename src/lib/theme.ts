/**
 * Theme persistence constants and the pre-paint bootstrap script.
 *
 * Client-safe. The theme is stored in a cookie (read by the root layout on the
 * server) and mirrored to localStorage so a cleared cookie can still restore
 * the visitor's choice. When neither exists, the system preference wins.
 */

export const THEME_COOKIE = "opskrifter_theme";
export const THEME_STORAGE_KEY = "opskrifter:theme";
export const THEME_MAX_AGE = 60 * 60 * 24 * 365;

export type Theme = "light" | "dark";

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

export function themeCookie(theme: Theme): string {
  return `${THEME_COOKIE}=${theme}; path=/; max-age=${THEME_MAX_AGE}; samesite=lax`;
}

export function nextTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

/**
 * Runs before paint from `next/script` in the root layout. Kept tiny and
 * defensive: any storage/cookie failure falls back to the system preference.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{
var d=document.documentElement;
var m=document.cookie.match(/(?:^|;\\s*)${THEME_COOKIE}=(light|dark)/);
var t=m?m[1]:null;
if(!t){var s=null;try{s=window.localStorage.getItem("${THEME_STORAGE_KEY}");}catch(e){}
if(s==="light"||s==="dark")t=s;}
if(!t){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}
d.classList.toggle("dark",t==="dark");
d.style.colorScheme=t;
}catch(e){}})();`;

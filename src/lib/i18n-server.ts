import { cookies } from "next/headers";

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  t,
  tCount,
  type Locale,
  type PluralKey,
  type TranslationKey,
  type TranslationParams,
} from "@/lib/i18n";

/**
 * Server-side locale helper. Reads the `opskrifter_lang` cookie so server
 * components can render the same language as the client provider.
 */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export interface ServerTranslator {
  locale: Locale;
  t: (key: TranslationKey, params?: TranslationParams) => string;
  tCount: (
    key: PluralKey,
    count: number,
    params?: TranslationParams,
  ) => string;
}

export async function getTranslator(): Promise<ServerTranslator> {
  const locale = await getLocale();
  return {
    locale,
    t: (key, params) => t(locale, key, params),
    tCount: (key, count, params) => tCount(locale, key, count, params),
  };
}

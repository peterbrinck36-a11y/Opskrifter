import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Script from "next/script";

import { I18nProvider } from "@/components/i18n-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { THEME_BOOTSTRAP_SCRIPT, THEME_COOKIE } from "@/lib/theme";

import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: {
      default: t(locale, "app.metaTitle"),
      template: `%s · ${t(locale, "app.name")}`,
    },
    description: t(locale, "app.description"),
    applicationName: "Opskrifter",
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3ea" },
    { media: "(prefers-color-scheme: dark)", color: "#141a17" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [locale, cookieStore] = await Promise.all([getLocale(), cookies()]);
  const dark = cookieStore.get(THEME_COOKIE)?.value === "dark";

  return (
    <html
      lang={locale}
      className={dark ? "dark" : undefined}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col bg-paper text-ink antialiased">
        <Script id="theme-bootstrap" strategy="beforeInteractive">
          {THEME_BOOTSTRAP_SCRIPT}
        </Script>
        <I18nProvider initialLocale={locale}>
          <a href="#main" className="skip-link">
            {t(locale, "app.skipToContent")}
          </a>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </I18nProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

import { FridgeSearch } from "@/components/fridge-search";
import { eyebrowClass } from "@/components/ui/styles";
import { getTranslator } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return {
    title: t("fridge.metaTitle"),
    description: t("fridge.metaDescription"),
  };
}

export default async function FridgePage() {
  const { t } = await getTranslator();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:px-8">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("recipe.allRecipes")}
      </Link>

      <header className="mt-6 max-w-2xl">
        <p className={eyebrowClass}>{t("fridge.eyebrow")}</p>
        <h1 className="mt-3 text-4xl leading-[1.05] text-ink sm:text-5xl">
          {t("fridge.title")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
          {t("fridge.intro")}
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-forest">
          <Sparkles className="size-3.5" aria-hidden="true" />
          {t("fridge.privacy")}
        </p>
      </header>

      <div className="mt-8">
        <FridgeSearch />
      </div>
    </div>
  );
}

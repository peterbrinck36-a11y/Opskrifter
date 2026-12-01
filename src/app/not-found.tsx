import Link from "next/link";

import { buttonStyles } from "@/components/ui/styles";
import { getTranslator } from "@/lib/i18n-server";

export default async function NotFound() {
  const { t } = await getTranslator();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-terracotta">
        {t("notFound.eyebrow")}
      </p>
      <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">
        {t("notFound.title")}
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
        {t("notFound.body")}
      </p>
      <Link href="/" className={`${buttonStyles("primary")} mt-7`}>
        {t("notFound.back")}
      </Link>
    </div>
  );
}

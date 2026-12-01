import type { Metadata } from "next";

import { ImportWorkspace } from "@/components/import-workspace";
import { getTranslator } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return {
    title: t("import.metaTitle"),
    description: t("import.metaDescription"),
  };
}

export default function ImportPage() {
  return <ImportWorkspace />;
}

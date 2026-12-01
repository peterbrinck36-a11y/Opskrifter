import type { Metadata } from "next";

import { ImportWorkspace } from "@/components/import-workspace";

export const metadata: Metadata = {
  title: "Import recipe",
  description:
    "Import a recipe from a link, a YouTube video, or a photo of a cookbook page.",
};

export default function ImportPage() {
  return <ImportWorkspace />;
}

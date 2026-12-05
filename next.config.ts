import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["better-sqlite3", "jsdom", "sharp", "mupdf", "playwright"],
  outputFileTracingIncludes: {
    "/api/**/*": [
      "./node_modules/@img/**/*",
      "./node_modules/sharp/**/*",
      "./node_modules/mupdf/**/*",
      "./node_modules/playwright/**/*",
      "./node_modules/playwright-core/**/*",
    ],
  },
  poweredByHeader: false,
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["better-sqlite3", "jsdom", "sharp", "mupdf"],
  outputFileTracingIncludes: {
    "/api/**/*": [
      "./node_modules/@img/**/*",
      "./node_modules/sharp/**/*",
      "./node_modules/mupdf/**/*",
    ],
  },
  poweredByHeader: false,
};

export default nextConfig;

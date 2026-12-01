import path from "node:path";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: process.env.DATA_DIR
      ? path.join(process.env.DATA_DIR, "recipes.db")
      : "./data/recipes.db",
  },
  strict: true,
  verbose: true,
});

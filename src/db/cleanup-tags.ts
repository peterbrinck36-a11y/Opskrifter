import fs from "node:fs";
import path from "node:path";

import { closeDb, getDbState } from "./index";
import { getDataDir, getDbPath } from "./paths";
import {
  cleanupRecipeTags,
  type TagCleanupResult,
  type TagCleanupTag,
} from "./tag-cleanup";

function formatTags(rows: TagCleanupTag[]): string {
  if (rows.length === 0) return "-";
  return rows.map((row) => `${row.name} (${row.category})`).join(", ");
}

function printPlan(result: TagCleanupResult, apply: boolean, dbPath: string): void {
  console.log(`[tags] ${apply ? "APPLY" : "DRY RUN"} - ${dbPath}`);

  for (const plan of result.plans) {
    if (plan.before.length === 0 && plan.after.length === 0) continue;
    console.log(`\n${plan.title}`);
    console.log(`  before (${plan.before.length}): ${formatTags(plan.before)}`);
    console.log(`  after  (${plan.after.length}): ${formatTags(plan.after)}`);
    if (plan.removed.length > 0) {
      console.log(`  removed: ${plan.removed.join(", ")}`);
    }
    if (plan.added.length > 0) {
      console.log(`  added: ${plan.added.join(", ")}`);
    }
    if (!plan.changed) console.log("  unchanged");
  }

  console.log(
    `\nSummary: ${result.recipes} recipes, ${result.beforeTotal} tags -> ${result.afterTotal} tags; ` +
      `${result.changedCount} recipes ${apply ? "updated" : "would be updated"}.`,
  );
}

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const dbPath = getDbPath();

  if (!fs.existsSync(dbPath)) {
    console.error(
      `No database found at ${dbPath}. Run "npm run db:migrate" and "npm run db:seed" first.`,
    );
    process.exitCode = 1;
    return;
  }

  // Maintenance commands must inspect the raw rows before the automatic cleanup.
  const state = getDbState({ skipTagCleanup: true });
  const plan = cleanupRecipeTags(state.db, { apply: false });
  printPlan(plan, apply, dbPath);

  if (!apply) {
    console.log("Dry run only. Re-run with --apply to write changes.");
    return;
  }

  if (plan.changedCount === 0) {
    console.log("Nothing to write.");
    return;
  }

  const backupPath = path.join(
    getDataDir(),
    "recipes.db.bak-before-tag-cleanup",
  );
  if (fs.existsSync(backupPath)) {
    console.log(`Keeping existing backup at ${backupPath}`);
  } else {
    await state.client.backup(backupPath);
    console.log(`Backup written to ${backupPath}`);
  }

  const result = cleanupRecipeTags(state.db, { apply: true });
  console.log(`Applied controlled-tag cleanup to ${result.changedCount} recipes.`);
}

main()
  .catch((error) => {
    console.error("Tag cleanup failed:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    closeDb();
  });

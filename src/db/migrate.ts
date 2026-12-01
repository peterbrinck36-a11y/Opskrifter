import { getDb, closeDb } from "./index";
import { getDbPath } from "./paths";

try {
  getDb();
  console.log(`Migrations applied to ${getDbPath()}`);
} finally {
  closeDb();
}

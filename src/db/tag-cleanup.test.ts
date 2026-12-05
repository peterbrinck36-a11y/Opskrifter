import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { cleanupRecipeTags } from "./tag-cleanup";
import * as schema from "./schema";

interface TestTag {
  name: string;
  category: string;
}

interface StoredTag {
  id: string;
  recipe_id: string;
  name: string;
  category: string;
}

function createTestDb() {
  const client = new Database(":memory:");
  client.exec(`
    CREATE TABLE recipes (
      id text PRIMARY KEY,
      title text NOT NULL,
      notes text,
      created_at integer
    );
    CREATE TABLE tags (
      id text PRIMARY KEY,
      recipe_id text NOT NULL,
      name text NOT NULL,
      category text NOT NULL DEFAULT 'other'
    );
  `);
  const db = drizzle(client, { schema });
  return { client, db };
}

function insertRecipe(
  client: Database.Database,
  id: string,
  title: string,
  tags: TestTag[],
  notes: string | null = null,
): void {
  client
    .prepare(
      "insert into recipes (id, title, notes, created_at) values (?, ?, ?, ?)",
    )
    .run(id, title, notes, Date.now());
  const insertTag = client.prepare(
    "insert into tags (id, recipe_id, name, category) values (?, ?, ?, ?)",
  );
  tags.forEach((tag, index) => {
    insertTag.run(`${id}-tag-${index}`, id, tag.name, tag.category);
  });
}

function readTags(
  client: Database.Database,
  recipeId: string,
): Array<{ name: string; category: string }> {
  return client
    .prepare(
      "select name, category from tags where recipe_id = ? order by rowid",
    )
    .all(recipeId) as Array<{ name: string; category: string }>;
}

function readAllTags(client: Database.Database): StoredTag[] {
  return client
    .prepare(
      "select id, recipe_id, name, category from tags order by rowid",
    )
    .all() as StoredTag[];
}

describe("cleanupRecipeTags", () => {
  it("canonicalizes aliases, drops junk, caps at five and preserves recipes", () => {
    const { client, db } = createTestDb();
    const junk = (name: string): TestTag => ({ name, category: "other" });

    insertRecipe(
      client,
      "recipe-1",
      "Test One",
      [
        junk("italian"),
        junk("DINNER"),
        junk("glutenfri"),
        junk("en pot"),
        junk("vegetarisk"),
        junk("chicken"),
        junk("easy"),
        junk("autumn"),
        junk("pasta"),
      ],
      "Keep this note",
    );
    insertRecipe(client, "recipe-2", "Test Two", [
      junk("Dessert"),
      junk("dessert"),
      junk("Snack"),
      junk("snacks"),
      junk("Baking"),
      junk("bake"),
      junk("gluten-free"),
      junk("gluten free"),
    ]);
    insertRecipe(client, "recipe-3", "No tags", []);

    const result = cleanupRecipeTags(db);

    expect(result.apply).toBe(true);
    expect(result.recipes).toBe(3);
    expect(result.beforeTotal).toBe(17);
    expect(result.afterTotal).toBe(9);
    expect(result.changedCount).toBe(2);

    expect(readTags(client, "recipe-1")).toEqual([
      { name: "Italian", category: "cuisine" },
      { name: "Dinner", category: "meal" },
      { name: "Gluten-free", category: "diet" },
      { name: "Vegetarian", category: "diet" },
      { name: "One-pot", category: "method" },
    ]);
    expect(readTags(client, "recipe-2")).toEqual([
      { name: "Dessert", category: "meal" },
      { name: "Snack", category: "meal" },
      { name: "Gluten-free", category: "diet" },
      { name: "Baking", category: "method" },
    ]);
    expect(readTags(client, "recipe-3")).toEqual([]);

    expect(
      client
        .prepare("select id, title, notes from recipes order by id")
        .all(),
    ).toEqual([
      { id: "recipe-1", title: "Test One", notes: "Keep this note" },
      { id: "recipe-2", title: "Test Two", notes: null },
      { id: "recipe-3", title: "No tags", notes: null },
    ]);
  });

  it("dry-run writes nothing and a second apply is a no-op", () => {
    const { client, db } = createTestDb();
    insertRecipe(client, "recipe-1", "Tag test", [
      { name: "one-pan", category: "method" },
      { name: "One Pan", category: "method" },
      { name: "gluten free", category: "diet" },
      { name: "easy", category: "other" },
    ]);

    const before = readAllTags(client);
    const plan = cleanupRecipeTags(db, { apply: false });

    expect(plan.apply).toBe(false);
    expect(plan.changedCount).toBe(1);
    expect(readAllTags(client)).toEqual(before);

    const first = cleanupRecipeTags(db);
    expect(first.changedCount).toBe(1);
    const afterFirst = readAllTags(client);
    expect(afterFirst.map((tag) => tag.name)).toEqual(["Gluten-free", "One-pot"]);

    const second = cleanupRecipeTags(db);
    expect(second.changedCount).toBe(0);
    expect(second.beforeTotal).toBe(second.afterTotal);
    expect(readAllTags(client)).toEqual(afterFirst);
  });
});

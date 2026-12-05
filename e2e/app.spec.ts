import { expect, test } from "@playwright/test";

import {
  collectConsoleErrors,
  expectNoHorizontalOverflow,
  expectThreeSeedRecipes,
  openTuscanChicken,
} from "./helpers";

test("library search, filters, and layout", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/");
  await expectThreeSeedRecipes(page);
  await expectNoHorizontalOverflow(page);

  const cardTags = page
    .getByTestId("recipe-card")
    .first()
    .getByTestId("recipe-tag");
  expect(await cardTags.count()).toBeLessThanOrEqual(3);
  const cardTagNames = (await cardTags.allTextContents()).map((name) =>
    name.trim().toLowerCase(),
  );
  expect(new Set(cardTagNames).size).toBe(cardTagNames.length);
  await expect(
    page.getByTestId("recipe-card").first().getByText(/^\+\d+$/),
  ).toHaveCount(0);

  const filterNames = (await page.getByTestId("tag-filter").allTextContents())
    .map((name) => name.replace(/\d+$/, "").trim().toLowerCase())
    .filter(Boolean);
  expect(new Set(filterNames).size).toBe(filterNames.length);
  expect(filterNames.join(" ")).not.toMatch(/\b(easy|creamy|chicken|autumn)\b/);

  await page.getByTestId("search-input").fill("chickpea");
  await page.getByTestId("search-input").press("Enter");
  await expect(page).toHaveURL(/q=chickpea/);
  await expect(page.getByTestId("recipe-card")).toHaveCount(1);
  await expect(
    page.getByTestId("recipe-card").filter({ hasText: "Smoky Chickpea Shakshuka" }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole("link", { name: "Clear filters" }).first().click();
  await expectThreeSeedRecipes(page);

  await page
    .getByTestId("tag-filters")
    .getByRole("link", { name: /^Dessert/ })
    .click();
  await expect(page).toHaveURL(/tag=Dessert/);
  await expect(page.getByTestId("recipe-card")).toHaveCount(1);
  await expect(
    page.getByTestId("recipe-card").filter({ hasText: "Brown Butter" }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  expect(errors).toEqual([]);
});

test("scaling, inline amounts, timers, and Cook Mode persistence", async ({
  page,
}) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/");
  await openTuscanChicken(page);
  await expectNoHorizontalOverflow(page);

  const detailTags = page.getByTestId("recipe-detail-tag");
  expect(await detailTags.count()).toBeLessThanOrEqual(5);
  const detailTagNames = (await detailTags.allTextContents()).map((name) =>
    name.trim().toLowerCase(),
  );
  expect(new Set(detailTagNames).size).toBe(detailTagNames.length);

  await page.getByTestId("scale-2").click();
  await expect(page.getByTestId("scale-current")).toContainText("2×");
  await expect(page.getByTestId("scale-current")).toContainText("8 servings");
  await expect(page.getByTestId("ingredient-amount").first()).toContainText("12");
  await expect(page.getByTestId("step-inline-amount").first()).toContainText(
    "12",
  );

  const timerPill = page.getByTestId("step-timer").first();
  await expect(timerPill).toBeVisible();
  await timerPill.click();
  const dock = page.getByTestId("timer-dock");
  await expect(dock).toBeVisible();
  await expect(page.getByTestId("timer-remaining")).toContainText(/0[56]:\d{2}/);

  await page.getByTestId("timer-pause").click();
  const paused = await page.getByTestId("timer-remaining").textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId("timer-remaining")).toHaveText(paused ?? "");
  await page.getByTestId("timer-reset").click();
  await expect(page.getByTestId("timer-remaining")).toHaveText("06:00");
  await page.getByTestId("timer-remove").click();
  await expect(dock).toBeHidden();

  await page.getByTestId("cook-mode-open").click();
  await expect(page.getByTestId("cook-mode")).toBeVisible();
  await expect(page.getByTestId("wake-lock-badge")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const ingredientCheckbox = page
    .getByTestId("cook-ingredient")
    .first()
    .locator('input[type="checkbox"]');
  await ingredientCheckbox.check();

  const stepCheckbox = page
    .getByTestId("cook-step")
    .first()
    .getByRole("checkbox");
  await stepCheckbox.click();
  await expect(stepCheckbox).toHaveAttribute("aria-checked", "true");

  await page.getByTestId("cook-mode-close").click();
  await expect(page.getByTestId("cook-mode")).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("recipe-title")).toHaveText(
    "Creamy Tuscan Chicken",
  );
  await page.getByTestId("cook-mode-open").click();
  await expect(page.getByTestId("cook-mode")).toBeVisible();
  await expect(
    page.getByTestId("cook-ingredient").first().locator('input[type="checkbox"]'),
  ).toBeChecked();
  await expect(
    page.getByTestId("cook-step").first().getByRole("checkbox"),
  ).toHaveAttribute("aria-checked", "true");

  expect(errors).toEqual([]);
});

test("create, edit, and delete a manual recipe", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/recipes/new");
  await expect(page.locator("#title")).toBeVisible();
  await page.locator("#title").fill("E2E Lemon Orzo");
  await page.locator("#description").fill("A bright weeknight pasta.");
  await page.locator("#ing-0-amount").fill("200");
  await page.locator("#ing-0-unit").fill("g");
  await page.locator("#ing-0-item").fill("orzo");
  await page
    .locator("#step-0-instruction")
    .fill("Boil the orzo for 9 minutes, then drain.");
  await page
    .getByTestId("tag-option")
    .filter({ hasText: /^Pasta$/ })
    .click();
  await page.getByRole("button", { name: "Save recipe" }).first().click();

  await expect(page).toHaveURL(/\/recipes\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("recipe-title")).toHaveText("E2E Lemon Orzo");
  await expect(
    page.getByTestId("recipe-detail-tag").filter({ hasText: "Pasta" }),
  ).toBeVisible();
  await expect(page.getByTestId("step-timer").first()).toContainText(/9 min/);
  await expectNoHorizontalOverflow(page);

  await page.getByRole("link", { name: /Edit recipe/ }).click();
  await expect(page).toHaveURL(/\/edit$/);
  await page.locator("#title").fill("E2E Lemon Orzo Updated");
  await page.getByRole("button", { name: "Save recipe" }).first().click();
  await expect(page).toHaveURL(/\/recipes\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("recipe-title")).toHaveText(
    "E2E Lemon Orzo Updated",
  );

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expectThreeSeedRecipes(page);
  await expectNoHorizontalOverflow(page);

  expect(errors).toEqual([]);
});

test("import page validates input and AI errors are clean", async ({
  page,
  request,
}) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/import");
  await expect(page.getByTestId("import-tab-url")).toBeVisible();
  await expect(page.getByTestId("import-tab-youtube")).toBeVisible();
  await expect(page.getByTestId("import-tab-photo")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByTestId("import-url-input").fill("");
  await page.getByRole("button", { name: "Import recipe" }).click();
  await expect(page.getByTestId("import-error")).toContainText(
    "Paste a recipe link first.",
  );

  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  const healthBody = (await health.json()) as {
    status: string;
    database: string;
    aiConfigured: boolean;
  };
  expect(healthBody.status).toBe("ok");
  expect(healthBody.database).toBe("ok");
  expect(healthBody.aiConfigured).toBe(false);

  const fridge = await request.post("/api/fridge", {
    data: { ingredients: "chicken thighs, cream, spinach" },
  });
  expect(fridge.status()).toBe(503);
  const fridgeBody = (await fridge.json()) as {
    error?: { code?: string };
  };
  expect(fridgeBody.error?.code).toBe("AI_NOT_CONFIGURED");

  expect(errors).toEqual([]);
});

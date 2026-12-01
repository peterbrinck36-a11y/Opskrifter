import { expect, test } from "@playwright/test";

import {
  collectConsoleErrors,
  expectNoHorizontalOverflow,
} from "./helpers";

test.use({ colorScheme: "light" });

test.describe("light system preference", () => {
  test("theme toggle switches, persists, and restores on reload", async ({
    page,
    context,
  }) => {
    const errors = collectConsoleErrors(page);
    const html = page.locator("html");

    await page.goto("/");
    await expect(html).not.toHaveClass(/dark/);
    await expectNoHorizontalOverflow(page);

    await page.getByTestId("theme-toggle").click();
    await expect(html).toHaveClass(/dark/);
    await expect
      .poll(() =>
        page.evaluate(() =>
          getComputedStyle(document.documentElement).colorScheme,
        ),
      )
      .toBe("dark");

    const cookies = await context.cookies();
    expect(
      cookies.find((cookie) => cookie.name === "opskrifter_theme")?.value,
    ).toBe("dark");
    expect(
      await page.evaluate(() => localStorage.getItem("opskrifter:theme")),
    ).toBe("dark");

    await page.reload();
    await expect(html).toHaveClass(/dark/);
    await expectNoHorizontalOverflow(page);

    await page.getByTestId("theme-toggle").click();
    await expect(html).not.toHaveClass(/dark/);
    await page.reload();
    await expect(html).not.toHaveClass(/dark/);

    expect(errors).toEqual([]);
  });
});

test.describe("dark system preference", () => {
  test.use({ colorScheme: "dark" });

  test("follows the system theme before any saved choice", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const html = page.locator("html");

    await page.goto("/");
    await expect(html).toHaveClass(/dark/);
    await expect
      .poll(() =>
        page.evaluate(() =>
          getComputedStyle(document.documentElement).colorScheme,
        ),
      )
      .toBe("dark");
    await expectNoHorizontalOverflow(page);

    await page.getByTestId("theme-toggle").click();
    await expect(html).not.toHaveClass(/dark/);
    await page.reload();
    await expect(html).not.toHaveClass(/dark/);
    await expectNoHorizontalOverflow(page);

    expect(errors).toEqual([]);
  });
});

test("language toggle renders Danish, persists, and leaves recipe content alone", async ({
  page,
  context,
}) => {
  const errors = collectConsoleErrors(page);
  const html = page.locator("html");

  await page.goto("/");
  await expect(html).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { name: "Recipes worth coming back to." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Import", exact: true }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByTestId("locale-toggle").click();
  await expect(html).toHaveAttribute("lang", "da");
  await expect(
    page.getByRole("heading", { name: "Opskrifter, du vender tilbage til." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Importér", exact: true }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const cookies = await context.cookies();
  expect(
    cookies.find((cookie) => cookie.name === "opskrifter_lang")?.value,
  ).toBe("da");
  expect(await page.evaluate(() => localStorage.getItem("opskrifter:lang"))).toBe(
    "da",
  );

  await page.reload();
  await expect(html).toHaveAttribute("lang", "da");
  await expect(
    page.getByRole("heading", { name: "Opskrifter, du vender tilbage til." }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Recipe content is stored data and must not be translated.
  const card = page
    .getByTestId("recipe-card")
    .filter({ hasText: "Creamy Tuscan Chicken" });
  await card
    .getByRole("link", { name: /Creamy Tuscan Chicken/i })
    .first()
    .click();
  await expect(page.getByTestId("recipe-title")).toHaveText(
    "Creamy Tuscan Chicken",
  );
  await expectNoHorizontalOverflow(page);

  expect(errors).toEqual([]);
});

import { expect, type Page } from "@playwright/test";

export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  return errors;
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
  expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

export async function expectThreeSeedRecipes(page: Page): Promise<void> {
  await expect(page.getByTestId("recipe-card")).toHaveCount(3);
}

export async function openTuscanChicken(page: Page): Promise<void> {
  const card = page
    .getByTestId("recipe-card")
    .filter({ hasText: "Creamy Tuscan Chicken" });
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: /Creamy Tuscan Chicken/i }).first().click();
  await expect(page.getByTestId("recipe-title")).toHaveText(
    "Creamy Tuscan Chicken",
  );
}

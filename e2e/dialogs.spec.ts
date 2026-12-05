import { expect, test } from "@playwright/test";

import { openTuscanChicken } from "./helpers";

test("AI edit dialog layers above the recipe content", async ({ page }) => {
  await page.goto("/");
  await openTuscanChicken(page);

  await page.getByTestId("modify-with-ai").click();
  const dialog = page.getByTestId("modify-dialog");
  await expect(dialog).toBeVisible();

  const topmost = await page.evaluate(() => {
    const dialog = document.querySelector('[data-testid="modify-dialog"]');
    if (!dialog) return false;
    const box = dialog.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.left + box.width / 2,
      box.bottom - 24,
    );
    return hit ? dialog.contains(hit) : false;
  });

  expect(topmost).toBe(true);
});

import { expect, test } from "@playwright/test";

test.describe("recipe detail at kitchen sizes", () => {
  test("Cook Mode controls stay inside the viewport", async ({ page }) => {
    await page.goto("/");
    const card = page
      .getByTestId("recipe-card")
      .filter({ hasText: "Creamy Tuscan Chicken" });
    await card.getByRole("link", { name: /Creamy Tuscan Chicken/i }).first().click();
    await page.getByTestId("cook-mode-open").click();

    const viewport = page.viewportSize();
    const dialog = page.getByTestId("cook-mode");
    await expect(dialog).toBeVisible();

    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(viewport!.width + 1);

    const controls = page.getByTestId("cook-mode-close");
    const controlBox = await controls.boundingBox();
    expect(controlBox).not.toBeNull();
    expect(controlBox!.x).toBeGreaterThanOrEqual(0);
    expect(controlBox!.x + controlBox!.width).toBeLessThanOrEqual(
      viewport!.width + 1,
    );

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

import { expect, test } from "@playwright/test";

test("the first page of a visit opens with the thread and the name, once", async ({ page }) => {
  await page.goto("/", { waitUntil: "commit" });
  const opening = page.locator(".opening");
  await expect(opening).toHaveCount(1);
  // Nothing under it is blocked, and it always takes itself away.
  await expect(opening).toHaveCSS("pointer-events", "none");
  await expect(opening).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator(".actions").getByRole("button", { name: "Book a session" })).toBeVisible();
  await page.goto("/services");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(opening).toHaveCount(0);
});

test("the opening leaves within its limit even when a picture never arrives", async ({ page }) => {
  await page.route("**/home/room*.webp", () => {});
  await page.route("**/home/lake*.webp", () => {});
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator(".opening")).toHaveCount(1);
  await expect(page.locator(".opening")).toHaveCount(0, { timeout: 4_500 });
});

test.describe("less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("there is no opening", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".opening")).toHaveCount(0);
  });
});

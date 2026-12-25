import { expect, test, type Page } from "@playwright/test";

type Seen = { times: number; from: number; to: number; touch: string; drawn: string };

/** Notes in the page when the opening comes and goes: it is too short to be looked for from outside. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const seen: Seen = { times: 0, from: 0, to: 0, touch: "", drawn: "" };
    Object.assign(window, { seen });
    let there = false;
    new MutationObserver(() => {
      const box = document.querySelector(".opening");
      if (box && !there) {
        seen.times += 1;
        seen.from = performance.now();
        requestAnimationFrame(() => {
          seen.touch = getComputedStyle(box).pointerEvents;
          seen.drawn = [...box.querySelectorAll("path, img")].map((e) => getComputedStyle(e).animationName).join();
        });
      }
      if (!box && there) seen.to = performance.now();
      there = box !== null;
    }).observe(document, { childList: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { seen: Seen }).seen);
}

test("the first page of a visit opens with the thread and the name, once", async ({ page }) => {
  const seen = await watch(page);
  await page.goto("/");
  const opening = page.locator(".opening");
  // It always takes itself away, and nothing under it is blocked meanwhile.
  await expect(opening).toHaveCount(0, { timeout: 5_000 });
  const { times, from, to, touch, drawn } = await seen();
  expect(times).toBe(1);
  expect(touch).toBe("none");
  expect(drawn).toBe("opening-draw,opening-logo");
  // Long enough to see the thread come undone, and over in about 1.1 seconds. The computer that tests is often busy.
  expect(to - from).toBeGreaterThan(850);
  expect(to - from).toBeLessThan(2_500);
  await expect(page.locator(".actions").getByRole("button", { name: "Book a session" })).toBeVisible();
  await page.goto("/services");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(opening).toHaveCount(0);
  expect((await seen()).times).toBe(0);
});

test("the opening leaves within its limit even when a picture never arrives", async ({ page }) => {
  const seen = await watch(page);
  await page.route("**/home/lake*.webp", () => {});
  await page.goto("/", { waitUntil: "commit" });
  await expect.poll(async () => (await seen()).to, { timeout: 4_500 }).toBeGreaterThan(0);
  await expect(page.locator(".opening")).toHaveCount(0);
  // A soft copy stands where the picture will be.
  await expect(page.locator(".lake img")).toHaveCSS("background-image", /^url\("data:image\/svg/);
});

test("the paintings of the other pages are fetched ahead, in the size this screen uses", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const asked: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/home/")) asked.push(new URL(request.url()).pathname); });
  await page.goto("/");
  for (const name of ["rest", "walk", "poppies"]) await expect.poll(() => asked).toContain(`/home/${name}-phone.webp`);
  expect(asked.filter((path) => /(rest|walk|poppies)(-1280)?\.webp$/.test(path))).toEqual([]);
  const headers = (await page.request.get("/home/rest-phone.webp")).headers();
  expect(headers["cache-control"]).toContain("max-age=2592000");
});

test.describe("less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("there is no opening", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".opening")).toHaveCount(0);
  });
});

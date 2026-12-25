import type { Page } from "@playwright/test";
import { at, expect, test } from "./world";

const bar = (page: Page) => page.getByRole("navigation", { name: "Quick links" });

/** A finger that goes down over an open pop-up. Made by hand, because a desktop browser has no touch events. */
async function swipeDown(page: Page, distance: number, ms: number) {
  await page.locator("dialog[open]").evaluate(async (sheet, { distance, ms }) => {
    await Promise.all(sheet.getAnimations().map((a) => a.finished));
    const send = (type: string, y: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(event, { touches: type === "touchend" ? [] : [{ clientX: 180, clientY: y }] });
      (sheet.querySelector("h2") ?? sheet).dispatchEvent(event);
    };
    const wait = (time: number) => new Promise((done) => setTimeout(done, time));
    send("touchstart", 400);
    for (let i = 1; i <= 5; i++) {
      await wait(ms / 5);
      send("touchmove", 400 + (distance * i) / 5);
    }
    send("touchend", 0);
  }, { distance, ms });
}

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the bar leads to the main places, shows where you are and knows who is logged in", async ({ page, world, context, baseURL }) => {
    await page.goto("/");
    await expect(bar(page).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await bar(page).getByRole("link", { name: "Services" }).click();
    await expect(page).toHaveURL(/\/services$/);
    await expect(bar(page).getByRole("link", { name: "Services" })).toHaveAttribute("aria-current", "page");
    await expect(bar(page).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current", "page");
    await expect(bar(page).getByRole("link", { name: "Profile" })).toBeHidden();
    await bar(page).getByRole("link", { name: "Log in" }).click();
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

    await world.logIn(context, await world.patient("Asha Example"), baseURL!);
    await page.goto("/account");
    await expect(bar(page).getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
    await expect(bar(page).getByRole("link", { name: "Log in" })).toHaveCount(0);
    await bar(page).getByRole("link", { name: "Our team" }).click();
    await expect(page).toHaveURL(/\/team$/);
    await expect(bar(page).getByRole("link", { name: "Profile" })).toBeVisible();
    await expect(bar(page).getByRole("link", { name: "Log in" })).toBeHidden();
    // Booking has its own button at the bottom.
    await bar(page).getByRole("link", { name: "Book" }).click();
    await expect(page.getByText("Step 1 of 6")).toBeVisible();
    await expect(bar(page)).toHaveCount(0);
  });

  test("the top holds only the logo and the profile icon, and what the menu held has a place", async ({ page, world, context, baseURL }) => {
    const top = () => page.locator("header").first().locator("a, button").evaluateAll((all) =>
      all.filter((e) => e.checkVisibility()).map((e) => e.getAttribute("aria-label") ?? "logo"));
    const places = [];
    for (const path of ["/", "/services", "/team", "/fees", "/login"]) {
      await page.goto(path);
      expect(await top(), path).toEqual(["logo", "Log in"]);
      places.push(await page.locator(".account-guest").evaluate((e) => Math.round(innerWidth - e.getBoundingClientRect().right)));
    }
    expect(new Set(places).size, `distance from the edge: ${places}`).toBe(1);
    await page.goto("/services");
    await page.getByRole("link", { name: "See the fees" }).first().click(); // each kind of therapy has one
    await expect(page).toHaveURL(/\/fees$/);
    await expect(bar(page).locator("[data-open]")).toHaveText("Services");
    await page.getByRole("banner").getByRole("link", { name: "Log in" }).click();
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

    await world.logIn(context, world.coordinator, baseURL!);
    for (const path of ["/", "/fees", "/account"]) {
      await page.goto(path);
      await expect(page.getByRole("button", { name: "My account" })).toBeVisible();
      expect(await top(), path).toEqual(["logo", "My account"]);
    }
  });

  test("the end of every page can be read above the bar", async ({ page, world, context, baseURL }) => {
    await world.logIn(context, world.coordinator, baseURL!);
    for (const path of ["/", "/fees", "/account", "/coordinator"]) {
      await page.goto(path);
      // Staff pages have no footer, so there the end is the end of the page itself.
      const last = path === "/coordinator" ? page.locator("main :is(section, ul, p):visible").last() : page.locator('footer a[href="tel:14416"]');
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      const [text, tabs] = [await last.boundingBox(), await page.locator(".phone-bar").boundingBox()];
      expect(text!.y + text!.height, path).toBeLessThanOrEqual(tabs!.y);
    }
  });

  test("the bar floats clear of the edge, and the top is slim and begins in the colour of the page", async ({ page, world, context, baseURL }) => {
    const check = async (path: string, colour: string) => {
      await page.goto(path);
      const bar = (await page.locator(".phone-bar").boundingBox())!;
      const left = 844 - bar.y - bar.height;
      expect(left, path).toBeGreaterThan(4); // Closer than this, Safari fills everything below it with one colour.
      expect(left, path).toBeLessThan(20);
      expect(bar.height, path).toBeLessThan(58);
      for (const link of await page.locator(".phone-bar a:visible").all()) expect((await link.boundingBox())!.height, path).toBeGreaterThanOrEqual(44);
      expect((await page.locator("header").first().boundingBox())!.height, path).toBeLessThanOrEqual(53);
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), path).toBe(colour);
    };
    await check("/", "rgb(196, 225, 249)");
    for (const path of ["/services", "/team", "/fees", "/login"]) await check(path, "rgb(247, 243, 235)");
    await world.logIn(context, world.coordinator, baseURL!);
    await check("/coordinator", "rgb(255, 255, 255)");
  });

  test("a pop-up rises from the bottom, comes back after a small pull and closes after a long one", async ({ page, world, context, baseURL }) => {
    await page.goto("/services");
    await page.locator("main").getByRole("button", { name: "Get in touch" }).click();
    const sheet = page.locator("#modal");
    await expect(sheet).toBeVisible();
    await swipeDown(page, 50, 400);
    await expect(sheet).toBeVisible();
    await expect.poll(async () => Math.round((await sheet.boundingBox())!.y + (await sheet.boundingBox())!.height)).toBe(844);
    await swipeDown(page, 220, 200);
    await expect(sheet).toBeHidden();

    // The same in the app, where pop-ups are another component.
    await world.logIn(context, world.clinician, baseURL!);
    await page.goto("/clinician/times");
    await page.getByRole("button", { name: "Add times" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await swipeDown(page, 220, 200);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Add times" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("the browser's Back goes one booking step back and keeps the answers", async ({ page, world }) => {
    await world.slot(at(3, "19:00"), "clinic");
    await page.goto("/fees");
    await page.goto("/book");
    const next = () => page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("checkbox", { name: "Burnout" }).check();
    await next();
    await page.getByRole("radio", { name: new RegExp(world.therapist.name) }).check();
    await next();
    await expect(page.getByText("Step 3 of 6")).toBeVisible();
    await page.goBack();
    await expect(page.getByText("Step 2 of 6")).toBeVisible();
    await expect(page.getByRole("radio", { name: new RegExp(world.therapist.name) })).toBeChecked();
    // The Back button on the page and the browser's own agree with each other.
    await page.getByRole("button", { name: "Previous", exact: true }).click();
    await expect(page.getByText("Step 1 of 6")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Burnout" })).toBeChecked();
    await next();
    await expect(page.getByText("Step 2 of 6")).toBeVisible();
    await page.goBack();
    await expect(page.getByText("Step 1 of 6")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/fees$/);
  });

  test("a tap answers at once, and only a slow page shows the logo", async ({ page, world, context, baseURL }) => {
    await world.logIn(context, world.coordinator, baseURL!);
    await page.goto("/coordinator");
    let answer = () => {};
    const asked = new Promise<void>((done) => { answer = done; });
    await page.route("**/coordinator/patients**", async (route) => { await asked; await route.continue(); });
    const tab = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Patients" });
    const colour = () => tab.evaluate((e) => getComputedStyle(e).color);
    const before = await colour();
    await tab.click();
    await expect.poll(colour).not.toBe(before);
    await expect(page.locator(".wait img")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("…");
    answer();
    await expect(page.getByRole("heading", { name: "Patients", level: 1 })).toBeVisible();
    await expect(page.locator(".wait")).toHaveCount(0);
  });

  test("moving between the site and the profile shows the logo and tab at once, resets on Back, and quick moves stay quiet", async ({ world, browser, baseURL }) => {
    // Block service workers here so route interception reliably holds full-document navigations (sw.js has its own test below).
    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    const page = await context.newPage();
    try {
      const active = "rgb(34, 86, 172)";
      const quiet = "rgb(60, 80, 100)";
      const holdGet = async (path: string) => {
        let release = () => {};
        let hit = () => {};
        const gate = new Promise<void>((done) => { release = done; });
        const requested = new Promise<void>((done) => { hit = done; });
        const pending: Promise<void>[] = [];
        const handler = async (route: Parameters<Parameters<Page["route"]>[1]>[0]) => {
          if (route.request().method() !== "GET") {
            await route.continue();
            return;
          }
          const work = (async () => {
            hit();
            await gate;
            await route.continue();
          })();
          pending.push(work);
          await work;
        };
        const pattern = (url: URL) => url.pathname === path;
        await page.route(pattern, handler);
        return {
          requested,
          async release() {
            release();
            await Promise.all(pending);
            await page.unroute(pattern, handler);
          },
        };
      };
      const checkTap = async (held: { requested: Promise<void>; release: () => Promise<void> }, tappedLabel: string, previousLabel: string) => {
        let reported: { atClick: unknown; atFrame: unknown } | null = null;
        let onReport = () => {};
        const gotReport = new Promise<void>((done) => { onReport = done; });
        const listen = (msg: { text: () => string }) => {
          if (!msg.text().startsWith("TAP_SNAP ")) return;
          reported = JSON.parse(msg.text().slice("TAP_SNAP ".length)) as { atClick: unknown; atFrame: unknown };
          onReport();
        };
        page.on("console", listen);
        try {
          await page.evaluate(({ tappedLabel, previousLabel }) => {
            const snap = () => {
              const wait = document.querySelector(".wait");
              const links = [...document.querySelectorAll(".phone-bar a")];
              const byLabel = (label: string) => links.find((a) => a.textContent?.trim() === label);
              const tapped = byLabel(tappedLabel);
              const previous = byLabel(previousLabel);
              const box = wait ? getComputedStyle(wait) : null;
              const img = wait?.querySelector("img") ?? null;
              const face = img ? getComputedStyle(img) : null;
              const tint = (el?: Element) => {
                const path = el?.querySelector(".tint");
                return path ? getComputedStyle(path).fill : null;
              };
              return {
                waitNow: wait?.classList.contains("wait-now") ?? false,
                opacity: box?.opacity,
                visibility: box?.visibility,
                animation: box?.animationName,
                imgSrc: img?.getAttribute("src"),
                imgVisibility: face?.visibility,
                imgDelay: face?.animationDelay,
                imgOpacity: face ? Number(face.opacity) : null,
                tappedColor: tapped ? getComputedStyle(tapped).color : null,
                tappedTint: tint(tapped),
                previousColor: previous ? getComputedStyle(previous).color : null,
                previousTint: tint(previous),
                barVisible: Boolean(document.querySelector(".phone-bar")?.checkVisibility()),
              };
            };
            window.addEventListener("click", () => {
              const atClick = snap();
              requestAnimationFrame(() => {
                console.log("TAP_SNAP " + JSON.stringify({ atClick, atFrame: snap() }));
              });
            }, { once: true });
          }, { tappedLabel, previousLabel });
          await bar(page).getByRole("link", { name: tappedLabel }).click();
          await Promise.all([gotReport, held.requested]);
          for (const phase of [reported!.atClick, reported!.atFrame]) {
            expect(phase).toMatchObject({
              waitNow: true,
              opacity: "1",
              visibility: "visible",
              animation: "none",
              imgSrc: "/brand/logo-colour.svg",
              imgVisibility: "visible",
              imgDelay: "0s",
              tappedColor: active,
              tappedTint: "rgb(127, 178, 255)",
              previousColor: quiet,
              previousTint: "rgb(255, 254, 250)",
              barVisible: true,
            });
            expect((phase as { imgOpacity: number }).imgOpacity).toBeGreaterThanOrEqual(0.9);
          }
          // Playwright locator checks wait for in-flight navigations, so capture the painted state before navigation finishes above.
          expect(new URL(page.url()).pathname).toBe(previousLabel === "Services" ? "/services" : "/account");
        } finally {
          page.off("console", listen);
        }
      };

      await world.logIn(context, await world.patient("Meera Example"), baseURL!);
      await page.goto("/services");
      await expect(bar(page).getByRole("link", { name: "Profile" })).toBeVisible();

      // Quick move inside the public site: Services -> Our team never visibly shows the logo.
      await page.evaluate(() => {
        const state = { shown: false };
        (window as Window & { __waitCheck?: typeof state }).__waitCheck = state;
        const check = () => {
          const el = document.querySelector(".wait");
          if (el) {
            const style = getComputedStyle(el);
            if (el.classList.contains("wait-now") || (style.visibility !== "hidden" && Number(style.opacity) > 0)) {
              state.shown = true;
            }
          }
        };
        new MutationObserver(check).observe(document.body, { childList: true, subtree: true, attributes: true });
        const tick = () => {
          check();
          if (location.pathname !== "/team") requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await bar(page).getByRole("link", { name: "Our team" }).click();
      await expect(page).toHaveURL(/\/team$/);
      await expect(page.locator(".wait")).toHaveCount(0);
      expect(await page.evaluate(() => (window as Window & { __waitCheck?: { shown: boolean } }).__waitCheck?.shown)).toBe(false);

      // Back to Services, then Services -> Profile (cross-document, held back).
      await bar(page).getByRole("link", { name: "Services" }).click();
      await expect(page).toHaveURL(/\/services$/);
      const account = await holdGet("/account");
      try {
        await checkTap(account, "Profile", "Services");
      } finally {
        await account.release();
      }
      await expect(page).toHaveURL(/\/account$/);
      await expect(page.locator(".wait")).toHaveCount(0);

      // Back to Services: no logo and Services is coloured again.
      await page.goBack();
      await expect(page).toHaveURL(/\/services$/);
      await expect(page.locator(".wait")).toHaveCount(0);
      await expect(bar(page)).not.toHaveAttribute("data-leaving");
      await expect(bar(page).locator("[data-tapped]")).toHaveCount(0);
      await expect(bar(page).getByRole("link", { name: "Services" })).toHaveAttribute("aria-current", "page");
      expect(await bar(page).getByRole("link", { name: "Services" }).evaluate((e) => getComputedStyle(e).color)).toBe(active);
      expect(await bar(page).getByRole("link", { name: "Profile" }).evaluate((e) => getComputedStyle(e).color)).toBe(quiet);

      // Profile -> Home (cross-document, held back), then Back to Profile.
      await page.goto("/account");
      await expect(bar(page).getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
      const home = await holdGet("/");
      try {
        await checkTap(home, "Home", "Profile");
      } finally {
        await home.release();
      }
      await expect(page).toHaveURL(/\/$/);
      await expect(page.locator(".wait")).toHaveCount(0);
      await page.goBack();
      await expect(page).toHaveURL(/\/account$/);
      await expect(page.locator(".wait")).toHaveCount(0);
      await expect(bar(page)).not.toHaveAttribute("data-leaving");
      await expect(bar(page).locator("[data-tapped]")).toHaveCount(0);
      await expect(bar(page).getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
      expect(await bar(page).getByRole("link", { name: "Profile" }).evaluate((e) => getComputedStyle(e).color)).toBe(active);
      expect(await bar(page).getByRole("link", { name: "Home" }).evaluate((e) => getComputedStyle(e).color)).toBe(quiet);
    } finally {
      await context.close();
    }
  });

  test("the box for the login code is still there after the phone unloads the page", async ({ page, world }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(world.email("away"));
    await page.getByRole("button", { name: "Send code" }).click();
    await expect(page.getByLabel("6-digit code")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("6-digit code")).toBeVisible();
    await page.getByRole("button", { name: "Use a different email" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem("pause-code-sent"))).toBeNull();
  });

  test("without internet a page says so, nothing else is kept, and it opens again by itself", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "Playwright can only cut the internet of a service worker in Chromium.");
    await page.goto("/fees");
    await page.evaluate(() => navigator.serviceWorker.ready.then((r) => new Promise<void>((done) => {
      if (r.active?.state === "activated") done();
      else r.active?.addEventListener("statechange", () => done());
    })));
    await page.goto("/team");
    await context.setOffline(true);
    await page.goto("/services").catch(() => {});
    await expect(page.getByRole("heading", { name: "No internet right now" })).toBeVisible();
    const kept = await page.evaluate(async () => {
      const names = await caches.keys();
      return (await Promise.all(names.map(async (name) => (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname)))).flat();
    });
    expect(kept).toEqual(["/offline.html"]);
    await context.setOffline(false);
    await expect(page.getByRole("heading", { name: "Bring whatever’s weighing on you" })).toBeVisible();
  });

  test("the closing drawing and heading are centred on Services and Fees", async ({ page }) => {
    for (const path of ["/services", "/fees"]) {
      await page.goto(path);
      const closing = page.locator(".sp-closing-blue");
      const box = (await closing.locator(".sp-ink").boundingBox())!;
      expect(Math.abs(box.x + box.width / 2 - 390 / 2), path).toBeLessThanOrEqual(2);
      expect(await closing.locator("p").evaluate((el) => getComputedStyle(el).textAlign), path).toBe("center");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    }
  });
});

test("a laptop has no bar, and pop-ups stay in the middle", async ({ page, browserName }) => {
  await page.goto("/services");
  // Only Chrome waits for the tap before it gets the booking page ahead.
  await expect(page.locator('script[type="speculationrules"]')).toHaveCount(browserName === "chromium" ? 1 : 0);
  await expect(page.locator(".phone-bar")).toBeHidden();
  await page.locator("header").getByRole("button", { name: "Get in touch" }).click();
  const box = (await page.locator("#modal").boundingBox())!;
  expect(box.y).toBeGreaterThan(40);
  expect(box.width).toBeLessThan(500);
});

test("the site can be put on a phone's home screen", async ({ page, request }) => {
  await page.goto("/");
  const manifest = await (await request.get((await page.locator('link[rel="manifest"]').getAttribute("href"))!)).json();
  expect(manifest).toMatchObject({ name: "The Pause", display: "standalone", start_url: "/" });
  for (const { src } of manifest.icons) expect((await request.get(src)).status(), src).toBe(200);
  await page.goto("/login");
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
});

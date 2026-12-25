import AxeBuilder from "@axe-core/playwright";
import { loadEnvConfig } from "@next/env";
import { expect, test, type Page } from "@playwright/test";

const PUBLIC_ROUTES = ["/", "/services", "/team", "/fees"] as const;
const VIEWPORT_WIDTHS = [320, 360, 390, 430, 768, 1024, 1440, 1920] as const;

const EXPECTED_BOOK_WA =
  "https://wa.me/919560333537?text=" +
  encodeURIComponent(
    "Hello The Pause, I’d like to book a session. Could you share available times and fees?"
  );
const EXPECTED_CONTACT_WA =
  "https://wa.me/919560333537?text=" +
  encodeURIComponent("Hello The Pause, I have a question about your clinic.");

function trackIssues(page: Page, baseOrigin: string) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const externalRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("requestfailed", (req) => {
    failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? "failed"})`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      failedRequests.push(`${res.url()} (HTTP ${res.status()})`);
    }
  });
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.origin !== baseOrigin
    ) {
      externalRequests.push(req.url());
    }
  });

  return {
    assertClean() {
      expect(consoleErrors, "console errors").toEqual([]);
      expect(pageErrors, "page errors").toEqual([]);
      expect(failedRequests, "failed requests").toEqual([]);
      expect(externalRequests, "external requests").toEqual([]);
    },
  };
}

for (const route of PUBLIC_ROUTES) {
  test(`${route} loads cleanly with no external/failed requests and safety links`, async ({
    page,
    baseURL,
  }) => {
    const issues = trackIssues(page, new URL(baseURL!).origin);
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("footer a[href='tel:112']")).toBeVisible();
    await expect(page.locator("footer a[href='tel:14416']")).toBeVisible();

    const twPrimary = await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--primary")
        .trim()
    );
    expect(twPrimary).toBe("");

    issues.assertClean();
  });
}

test("new pages do not mention out-of-scope services", async ({ page }) => {
  // The site is built with the same settings as this file reads.
  const { combinedEnv } = loadEnvConfig(process.cwd());
  const onlineOpen = combinedEnv.NEXT_PUBLIC_ONLINE_OPEN === "true";
  const forbidden =
    /\b(child|children|couple|couples|family|assessment|assessments|psychiatry|corporate)\b/i;

  for (const route of ["/services", "/team", "/fees"] as const) {
    await page.goto(route);
    const mainText = (await page.locator("main").textContent()) ?? "";
    expect(mainText, `${route} main content`).not.toMatch(forbidden);
    if (!onlineOpen) expect(mainText, `${route} main content`).not.toMatch(/\bonline\b/i);
  }
});

test("no horizontal overflow on all public pages across widths", async ({
  page,
}) => {
  for (const width of VIEWPORT_WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route, { waitUntil: "load" });
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      );
      expect(
        overflow,
        `overflow at ${width}px on ${route}`
      ).toBeLessThanOrEqual(1);
    }
  }
});

test("header navigation marks current page and mobile menu works with Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });

  await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute(
    "aria-current",
    "page"
  );

  for (const [label, path] of [
    ["Services", "/services"],
    ["Our team", "/team"],
    ["Home", "/"],
  ] as const) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`${path === "/" ? "\\/$" : path}$`));
    await expect(nav.getByRole("link", { name: label })).toHaveAttribute(
      "aria-current",
      "page"
    );
  }

  // Mobile menu
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("footer nav.footer-links")).toBeVisible();
  const footerNavOpacity = await page
    .locator("footer nav.footer-links")
    .evaluate((el) => getComputedStyle(el).opacity);
  expect(footerNavOpacity).toBe("1");
  // The bar at the bottom has the main places, so the top holds only the logo. The rest is in the footer.
  const menuButton = page.locator("#menu");
  await expect(menuButton).toBeHidden();
  await expect(page.locator("header [data-contact]")).toBeHidden();
  await page.locator("footer").getByRole("button", { name: "Get in touch" }).click();
  await expect(page.locator("#modal #title")).toHaveText("Get in touch");
  await page.keyboard.press("Escape");
  await expect(page.locator("#modal")).toBeHidden();

  // Every page has the bar, also one that was not found. Only a site whose booking is closed has none, and keeps the menu.
  await page.goto("/nowhere");
  await expect(menuButton).toBeHidden();
  await page.locator(".phone-bar").evaluate((bar) => bar.remove());
  await expect(menuButton).toBeVisible();
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");

  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  await expect(nav).toHaveClass(/\bopen\b/);

  await page.keyboard.press("Escape");
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(menuButton).toBeFocused();

  // Here "Get in touch" is in the menu.
  await expect(page.locator("header [data-contact]")).toBeHidden();
  await menuButton.click();
  await nav.getByRole("button", { name: "Get in touch" }).click();
  await expect(page.locator("#modal #title")).toHaveText("Get in touch");
  await expect(nav).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("#modal")).toBeHidden();
  await expect(menuButton).toBeFocused();

  // Outside click closes menu. The open menu starts 20px from the edge, so click beside it.
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  const menuEdge = await nav.evaluate((el) => el.getBoundingClientRect().left);
  expect(menuEdge).toBeGreaterThan(8);
  await page.locator("main").click({ position: { x: 8, y: 200 } });
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
});

test("booking and contact dialogs open with exact WhatsApp and phone links on every page", async ({
  page,
}) => {
  for (const route of PUBLIC_ROUTES) {
    await page.goto(route);

    // Get in touch dialog from header
    await page.locator("header [data-contact]").click();
    const dialog = page.locator("#modal");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("#title")).toHaveText("Get in touch");
    await expect(dialog.locator('a[href^="https://wa.me/"]')).toHaveAttribute(
      "href",
      EXPECTED_CONTACT_WA
    );
    await expect(dialog.locator('a[href^="tel:"]')).toHaveAttribute(
      "href",
      "tel:+919560333537"
    );
    await dialog.locator(".close").click();
    await expect(dialog).toBeHidden();

    // Book a session dialog (present on /, /services, /fees directly and in footer on all pages)
    const bookTrigger = page.locator("main [data-book]").first();
    if ((await bookTrigger.count()) > 0) {
      await bookTrigger.click();
    } else {
      await page.locator("footer [data-book]").click();
    }
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("#title")).toHaveText("Book a session");
    await expect(dialog.locator('a[href^="https://wa.me/"]')).toHaveAttribute(
      "href",
      EXPECTED_BOOK_WA
    );
    await expect(dialog.locator('a[href^="tel:"]')).toHaveAttribute(
      "href",
      "tel:+919560333537"
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
});

test("enlarged flower print modal mirrors mind.webp and uses full-size file", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Enlarge the flower print" }).click();
  const dialog = page.locator("#modal");
  await expect(dialog).toBeVisible();
  const img = dialog.locator("img.art-view");
  await expect(img).toHaveAttribute("src", "/home/mind.webp");
  await expect(img).toHaveClass(/\bmirrored\b/);
  await dialog.locator(".close").click();
});

test("landscape images are deferred on initial homepage load", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (req) => requested.push(req.url()));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const initialLandscapes = requested.filter((url) =>
    /\/home\/(meadow|meadow-vertical|shore|pines)\.webp/.test(url)
  );
  expect(initialLandscapes).toEqual([]);

  // Shore and pines must still not download even after idle
  await page.waitForTimeout(1200);
  const eagerOthers = requested.filter((url) =>
    /\/home\/(shore|pines)\.webp/.test(url)
  );
  expect(eagerOthers).toEqual([]);
});

test("one-minute rest counts down, exits on Escape with focus return, and landscape/sound controls respond", async ({
  page,
}) => {
  await page.goto("/");
  const quietBtn = page.locator("#quiet");
  await quietBtn.click();

  await expect(page.locator("body")).toHaveClass(/\bstill\b/);
  await expect(page.locator(".rest")).toBeVisible();

  const timer = page.locator('[role="timer"]');
  await expect(timer).toHaveText(/^(1:00|0:59)$/);
  await page.waitForTimeout(1300);
  const afterTick = (await timer.textContent()) ?? "";
  expect(afterTick).toMatch(/^0:5[6-9]$/);

  // Switch landscape
  await page.getByRole("button", { name: "Shore" }).click();
  await expect(page.locator("#home")).toHaveAttribute("data-scene", "1");
  await expect(page.getByRole("button", { name: "Shore" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  // Toggle sound control
  const soundBtn = page.locator(".sound");
  await soundBtn.click();
  await expect(soundBtn).toHaveAttribute("aria-pressed", "true");
  await expect(soundBtn).toContainText("Sound on");

  // Exit with Escape — body.still cleared, focus returned to #quiet
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).not.toHaveClass(/\bstill\b/);
  await expect(page.locator(".rest")).toBeHidden();
  await expect(quietBtn).toBeFocused();
  await expect(soundBtn).toHaveAttribute("aria-pressed", "false");

  // Start again, navigate away via JS link or logo, verify clean teardown and return works
  await quietBtn.click();
  await expect(page.locator("body")).toHaveClass(/\bstill\b/);
  await page.evaluate(() => {
    window.history.pushState({}, "", "/services");
  });
  await page.goto("/services");
  await expect(page.locator("body")).not.toHaveClass(/\bstill\b/);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Home" }).click();
  await quietBtn.click();
  await expect(page.locator("body")).toHaveClass(/\bstill\b/);
  await page.locator("#finish").click();
  await expect(page.locator("body")).not.toHaveClass(/\bstill\b/);
});

test("reduced motion shows all homepage content immediately", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const opacities = await page.evaluate(() =>
    [...document.querySelectorAll(".split > div, #clinic .wrap > div")].map(
      (el) => getComputedStyle(el).opacity
    )
  );
  expect(opacities.length).toBeGreaterThan(0);
  for (const opacity of opacities) {
    expect(opacity).toBe("1");
  }
});

test("opening modal with mouse focuses heading without outline and keeps orange ring for keyboard Tab", async ({
  page,
  browserName,
}) => {
  const prevFocusKey = browserName === "webkit" ? "Shift+Alt+Tab" : "Shift+Tab";
  const nextFocusKey = browserName === "webkit" ? "Alt+Tab" : "Tab";

  await page.goto("/");
  await page.locator("main [data-book]").first().click();

  const dialog = page.locator("#modal");
  await expect(dialog).toBeVisible();
  const title = dialog.locator("#title");
  await expect(title).toBeFocused();

  const titleOutline = await title.evaluate(
    (el) => getComputedStyle(el).outlineStyle
  );
  expect(titleOutline).toBe("none");

  const closeBtn = dialog.locator(".close");
  await expect(closeBtn).not.toBeFocused();

  await page.keyboard.press(prevFocusKey);
  await expect(closeBtn).toBeFocused();
  const closeOutline = await closeBtn.evaluate((el) => ({
    style: getComputedStyle(el).outlineStyle,
    color: getComputedStyle(el).outlineColor,
  }));
  expect(closeOutline.style).toBe("solid");
  expect(closeOutline.color).toBe("rgb(170, 73, 10)");

  // Forward Tab from close reaches primary action with orange keyboard ring
  await page.keyboard.press(nextFocusKey);
  await expect(dialog.locator("a.solid")).toBeFocused();
  const waOutline = await dialog.locator("a.solid").evaluate((el) => ({
    style: getComputedStyle(el).outlineStyle,
    color: getComputedStyle(el).outlineColor,
  }));
  expect(waOutline.style).toBe("solid");
  expect(waOutline.color).toBe("rgb(170, 73, 10)");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // Same check for "Get in touch"
  await page.locator("header [data-contact]").click();
  await expect(dialog).toBeVisible();
  await expect(title).toBeFocused();
  await expect(closeBtn).not.toBeFocused();
  await closeBtn.click();
  await expect(dialog).toBeHidden();
});

test("all public text stays visible when JavaScript is disabled", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const route of PUBLIC_ROUTES) {
    await page.goto(`${baseURL}${route}`);
    const hiddenSections = await page.evaluate(() =>
      [...document.querySelectorAll("main section, main article, .split > div")]
        .filter((el) => parseFloat(getComputedStyle(el).opacity) < 1)
        .length
    );
    expect(hiddenSections, `hidden sections without JS on ${route}`).toBe(0);
  }
  await context.close();
});

test("homepage lettering uses full dry-brush image with no SVG mask and plays once per visit", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const img = page.locator(".writing img.heard-final");
  await expect(img).toHaveAttribute("src", "/home/heard-brush.webp");
  await expect(page.locator("#ink")).toHaveCount(0);

  // Finished lettering is visible right away with no writing animation layers.
  await expect(img).toBeVisible();
  await expect(img).toHaveCSS("opacity", "1");
  await expect(page.locator("[data-writing]")).toHaveCount(0);
  await expect(page.locator(".heard-window")).toHaveCount(0);

  // Returning to Home via client-side nav should show finished lettering immediately.
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Services" })
    .click();
  await expect(page).toHaveURL(/\/services$/);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Home" })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await expect(img).toBeVisible();
  await expect(img).toHaveCSS("opacity", "1");
  await expect(page.locator("[data-writing]")).toHaveCount(0);
  await expect(page.locator(".heard-window")).toHaveCount(0);
});

test("clinic address and Google Maps link appear in clinic section, footer and Get in touch modal", async ({
  page,
}) => {
  const expectedAddress =
    "Flat no. 26, Rehayashi Apartment, Pocket 7, Sector 12 Dwarka, New Delhi, Delhi 110078";
  const expectedMaps = "https://maps.app.goo.gl/BBUp2wv6ypBtrQiw9";

  await page.goto("/");
  await expect(page.locator("#clinic")).toContainText(expectedAddress);
  const clinicMaps = page.locator("#clinic a.maps-link");
  await expect(clinicMaps).toHaveText("Open in Google Maps");
  await expect(clinicMaps).toHaveAttribute("href", expectedMaps);
  await expect(clinicMaps).toHaveAttribute("target", "_blank");
  await expect(clinicMaps).toHaveAttribute("rel", "noopener noreferrer");

  await expect(page.locator("footer")).toContainText(expectedAddress);
  const footerMaps = page.locator("footer a.maps-link");
  await expect(footerMaps).toHaveAttribute("href", expectedMaps);
  await expect(footerMaps).toHaveAttribute("target", "_blank");
  await expect(footerMaps).toHaveAttribute("rel", "noopener noreferrer");

  await page.locator("header [data-contact]").click();
  const dialog = page.locator("#modal");
  await expect(dialog).toContainText(expectedAddress);
  const modalMaps = dialog.locator("a.maps-link");
  await expect(modalMaps).toHaveText("Open in Google Maps");
  await expect(modalMaps).toHaveAttribute("href", expectedMaps);
  await expect(modalMaps).toHaveAttribute("target", "_blank");
  await expect(modalMaps).toHaveAttribute("rel", "noopener noreferrer");
});

test("talking illustration has no CSS blend mode and no hydration warnings on any page", async ({
  page,
}) => {
  const warnings: string[] = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (/hydrat/i.test(text)) warnings.push(text);
  });
  page.on("pageerror", (err) => {
    if (/hydrat/i.test(err.message)) warnings.push(err.message);
  });

  for (const route of PUBLIC_ROUTES) {
    await page.goto(route, { waitUntil: "networkidle" });
    await page.waitForTimeout(150);
  }
  expect(warnings, "hydration warnings in clean browser").toEqual([]);

  await page.goto("/", { waitUntil: "networkidle" });
  const talkingBlend = await page
    .locator("img.conversation")
    .evaluate((el) => getComputedStyle(el).mixBlendMode);
  expect(talkingBlend).toBe("normal");

  // Fees Good to know: no cup note, calendar icon for Changing or cancelling
  await page.goto("/fees");
  await expect(page.locator(".sp-note-tape")).toHaveCount(0);
  const cancelHref = await page
    .locator(".sp-policy-item dt", { hasText: "Changing or cancelling" })
    .locator("use")
    .getAttribute("href");
  expect(cancelHref).toBe("#calendar-sketch");
});

test("no double separator lines on /team, /fees and /services", async ({
  page,
}) => {
  for (const width of [390, 1440] as const) {
    await page.setViewportSize({ width, height: 900 });

    await page.goto("/team");
    const teamBorders = await page.evaluate(() => ({
      introBottom: getComputedStyle(document.querySelector(".sp-intro")!)
        .borderBottomWidth,
      firstTop: getComputedStyle(
        document.querySelector(".sp-team-row:first-child")!
      ).borderTopWidth,
      secondTop: getComputedStyle(
        document.querySelector(".sp-team-row:nth-child(2)")!
      ).borderTopWidth,
      lastBottom: getComputedStyle(
        document.querySelector(".sp-team-row:last-child")!
      ).borderBottomWidth,
    }));
    expect(teamBorders, `/team borders at ${width}px`).toEqual({
      introBottom: "0px",
      firstTop: "1px",
      secondTop: "1px",
      lastBottom: "1px",
    }); // each therapist is a card of its own

    await page.goto("/fees");
    const feesBorders = await page.evaluate(() => ({
      introBottom: getComputedStyle(document.querySelector(".sp-intro")!)
        .borderBottomWidth,
      tableTop: getComputedStyle(document.querySelector(".sp-table")!)
        .borderTopWidth,
      lastRowBottom: getComputedStyle(
        document.querySelector(".sp-table tbody tr:last-child")!
      ).borderBottomWidth,
      lastCellBottom: getComputedStyle(
        document.querySelector(".sp-table tbody tr:last-child td:last-child")!
      ).borderBottomWidth,
    }));
    expect(feesBorders, `/fees borders at ${width}px`).toEqual({
      introBottom: "0px",
      tableTop: "0px",
      lastRowBottom: "0px",
      lastCellBottom: "0px",
    });

    await page.goto("/services");
    const servicesBorders = await page.evaluate(() => ({
      introBottom: getComputedStyle(document.querySelector(".sp-intro")!)
        .borderBottomWidth,
      firstTop: getComputedStyle(
        document.querySelector(".sp-service-row:first-child")!
      ).borderTopWidth,
      secondTop: getComputedStyle(
        document.querySelector(".sp-service-row:nth-child(2)")!
      ).borderTopWidth,
      lastBottom: getComputedStyle(
        document.querySelector(".sp-service-row:last-child")!
      ).borderBottomWidth,
    }));
    expect(servicesBorders, `/services borders at ${width}px`).toEqual({
      introBottom: "0px",
      firstTop: "1px",
      secondTop: "1px",
      lastBottom: "1px",
    }); // each therapist is a card of its own
  }
});

test("label icons are consistent across pages, rows are centred, and closing sections are cream", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto("/services");
  const serviceIcons = await page.evaluate(() => {
    const out: Array<{ label: string; href: string | null; diffY: number }> = [];
    document.querySelectorAll(".sp-fact-row").forEach((row) => {
      const dt = row.querySelector("dt")!;
      const dd = row.querySelector("dd")!;
      const use = dt.querySelector("use");
      const dtRect = dt.getBoundingClientRect();
      const ddRect = dd.getBoundingClientRect();
      out.push({
        label: dt.textContent?.trim() ?? "",
        href: use?.getAttribute("href") ?? null,
        diffY: Math.abs(
          dtRect.top + dtRect.height / 2 - (ddRect.top + ddRect.height / 2)
        ),
      });
    });
    return out;
  });
  expect(serviceIcons.length).toBeGreaterThanOrEqual(6);
  for (const item of serviceIcons) {
    if (item.label === "Where") expect(item.href).toBe("#window");
    if (item.label === "Session length") expect(item.href).toBe("#clock");
    if (item.label === "Fee") expect(item.href).toBe("#rupee");
    expect(item.diffY, `vertical center diff for ${item.label}`).toBeLessThanOrEqual(2);
  }

  // Between the yellow and the navy: never cream (it looked like a stripe), but the blue wall or a painting
  for (const route of ["/services", "/team", "/fees"] as const) {
    await page.goto(route);
    const bandInfo = await page.evaluate(() => {
      const sections = [...document.querySelectorAll("main > section")];
      const last = sections[sections.length - 1];
      const yellowCount = document.querySelectorAll(".sp-band-yellow").length;
      return {
        lastIsYellow: last.classList.contains("sp-band-yellow"),
        lastIsBlueOrPainting: getComputedStyle(last).backgroundColor === "rgb(201, 225, 245)" || last.querySelector("picture") !== null,
        yellowCount,
      };
    });
    expect(bandInfo.lastIsYellow, `${route} last section yellow`).toBe(false);
    expect(bandInfo.lastIsBlueOrPainting, `${route} last section blue or a painting`).toBe(true);
    expect(bandInfo.yellowCount, `${route} yellow band count`).toBeLessThanOrEqual(
      route === "/team" ? 0 : 1
    );
  }

  // The fee stands right under each name on Our team, without opening anything. Only a missing one is named in the details, with the same icon.
  await page.goto("/team");
  const cards = page.getByRole("article").filter({ has: page.locator(".sp-team-name") });
  expect(await cards.count()).toBeGreaterThan(0);
  for (const card of await cards.all()) {
    const missing = card.locator(".sp-team-details dt", { hasText: "Fee" });
    if (await missing.count()) expect(await missing.locator("use").getAttribute("href")).toBe("#rupee");
    else await expect(card.locator(".sp-team-name .sp-team-fee")).toContainText(/₹\d/);
  }
});

test("phone tap targets are at least 44px tall at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const heights = [];
  for (const path of ["/services", "/nowhere"]) {
    await page.goto(path);
    if (path === "/nowhere") {
      // As when booking is closed: no bar, but a menu.
      await page.locator(".phone-bar").evaluate((bar) => bar.remove());
      await page.locator("#menu").click();
      await page.waitForTimeout(260);
    }
    heights.push(...await page.evaluate(() => {
    const els = [
      document.querySelector("header .nav-contact"),
      document.querySelector(".sp-fee-more"),
      ...document.querySelectorAll(".phone-bar a"),
      document.querySelector("#menu"),
      ...document.querySelectorAll("header nav a"),
      ...document.querySelectorAll("footer nav.footer-links :is(a, button)"),
      document.querySelector("footer a[href^='tel:']"),
    ].filter((el): el is Element => el !== null && el.checkVisibility());
    return els.map((el) => ({
      text: el.textContent?.trim() || el.id,
      height: Math.round(el.getBoundingClientRect().height),
    }));
    }));
  }
  expect(heights.length).toBeGreaterThan(24); // one fewer since Fees left the menu
  for (const h of heights) {
    expect(h.height, `tap target ${h.text}`).toBeGreaterThanOrEqual(44);
  }
});

for (const route of PUBLIC_ROUTES) {
  test(`axe accessibility check on ${route} (no serious or critical violations)`, async ({
    page,
  }) => {
    await page.goto(route, { waitUntil: "networkidle" });
    if (route === "/") {
      await expect(page.locator(".writing img.heard-final")).toBeVisible();
      await expect(page.locator(".writing img.heard-final")).toHaveCSS("opacity", "1");
      await expect(page.locator("[data-writing]")).toHaveCount(0);
      await expect(page.locator(".heard-window")).toHaveCount(0);
    }
    await page.evaluate(async () => {
      document.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
      await document.fonts.ready;
    });
    // Allow reveal and hero settle transitions to finish before measuring color contrast.
    await page.waitForTimeout(route === "/" ? 1200 : 600);
    const results = await new AxeBuilder({ page }).analyze();
    const severe = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical"
    );
    if (severe.length > 0) {
      console.log(
        `AXE_SEVERE ${route}:`,
        JSON.stringify(
          severe.map((v) => ({
            id: v.id,
            impact: v.impact,
            description: v.description,
            nodes: v.nodes.slice(0, 3).map((n) => n.html),
          })),
          null,
          2
        )
      );
    }
    expect(severe, `${route} serious/critical axe violations`).toEqual([]);
  });
}

test("only therapist cards slide over each other, and nothing gets lost under them", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/team");
  const cards = page.locator(".sp-deck > article");
  await expect(page.locator("html")).toHaveClass(/stacking/);
  await expect(cards.first()).toHaveCSS("position", "sticky");
  const topOf = (i: number) => cards.nth(i).evaluate((card) => Math.round(card.getBoundingClientRect().top));

  // The painting at the top scrolls away like any page. Nothing slides over it.
  const [painting, list] = [page.locator("main > section").nth(0), page.locator("main > section").nth(1)];
  await expect(painting).toHaveCSS("position", "relative");
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
  const [above, below] = [await painting.boundingBox(), await list.boundingBox()];
  expect(Math.abs(above!.y + above!.height - below!.y)).toBeLessThan(1);
  expect(await painting.evaluate((e) => Math.round(e.getBoundingClientRect().top + window.scrollY - (e as HTMLElement).offsetTop))).toBe(0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));

  // The first card stays while the second comes up over it.
  const place = await topOf(0);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), place + 120);
  expect(await topOf(0)).toBe(14);
  const second = await topOf(1);
  expect(second).toBeLessThan(14 + (await cards.first().evaluate((card) => (card as HTMLElement).offsetHeight)));
  expect(second).toBeGreaterThan(14);

  // "Read more" lets go of a card, and its name stays where it was.
  await page.evaluate((y) => window.scrollBy({ top: y, behavior: "instant" }), second + 20);
  const held = await topOf(1);
  await cards.nth(1).locator("summary").evaluate((summary) => (summary as HTMLElement).click());
  await expect(cards.nth(1).locator("details")).toHaveAttribute("open", "");
  await expect(cards.nth(1)).toHaveCSS("position", "relative");
  expect(Math.abs((await topOf(1)) - held)).toBeLessThan(2);

  // Closing it again leaves no empty room in the card.
  const usual = await cards.first().evaluate((card) => (card as HTMLElement).offsetHeight);
  await cards.nth(1).locator("summary").evaluate((summary) => (summary as HTMLElement).click());
  await expect.poll(() => cards.nth(1).evaluate((card) => (card as HTMLElement).offsetHeight)).toBeLessThanOrEqual(Math.ceil(usual * 1.35));
  await page.waitForTimeout(700);
  expect(await cards.nth(1).evaluate((card) => (card as HTMLElement).offsetHeight)).toBeLessThanOrEqual(Math.ceil(usual * 1.35));

  // Everything else scrolls like any page: other cards, and the coloured sections.
  for (const path of ["/", "/services", "/fees", "/team"]) {
    await page.goto(path);
    const held = await page.locator("main > section, .sp-cards:not(.sp-deck) > *").evaluateAll((parts) =>
      parts.filter((part) => getComputedStyle(part).position === "sticky").length);
    expect(held, path).toBe(0);
  }
  await page.goto("/");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.locator("footer").getByRole("link", { name: "Our clinic" }).click();
  await expect.poll(() => page.locator("#clinic h2").evaluate((h) => Math.round(h.getBoundingClientRect().top))).toBeGreaterThan(20);
  await expect(page.locator("#clinic h2")).toBeInViewport();
});

test("with less motion nothing is held while scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/services");
  await expect(page.locator("html")).not.toHaveClass(/stacking/);
  await expect(page.locator("main > section").first()).toHaveCSS("position", "relative");
});

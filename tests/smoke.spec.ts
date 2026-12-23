import { expect, test, type Page } from "@playwright/test";

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "x-robots-tag": "noindex, nofollow",
} as const;

function trackPageIssues(page: Page, baseOrigin: string) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const externalRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  page.on("requestfailed", (request) => {
    failedRequests.push(
      `${request.url()} (${request.failure()?.errorText ?? "failed"})`
    );
  });

  page.on("response", (response) => {
    if (response.status() >= 400) {
      failedRequests.push(`${response.url()} (HTTP ${response.status()})`);
    }
  });

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.origin !== baseOrigin
    ) {
      externalRequests.push(request.url());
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

function assertSecurityHeaders(headers: Record<string, string>) {
  for (const [key, expected] of Object.entries(SECURITY_HEADERS)) {
    expect(headers[key], `header ${key}`).toBe(expected);
  }
}

test("public site / loads cleanly without Tailwind and with security headers", async ({
  page,
  baseURL,
}) => {
  const issues = trackPageIssues(page, new URL(baseURL!).origin);
  const response = await page.goto("/");

  expect(response).not.toBeNull();
  expect(response!.status()).toBe(200);
  assertSecurityHeaders(response!.headers());

  await expect(
    page.getByRole("heading", { level: 1, name: /A space to\s+feel heard\./i })
  ).toBeVisible();

  const robotsMeta = page.locator('meta[name="robots"]');
  await expect(robotsMeta).toHaveAttribute("content", /noindex/i);

  const hasTailwind = await page.evaluate(() => {
    const bodyMargin = getComputedStyle(document.body).margin;
    const stylesheetCount = document.styleSheets.length;
    const hasTwVar = getComputedStyle(document.documentElement)
      .getPropertyValue("--primary")
      .trim();
    const inkVar = getComputedStyle(document.documentElement)
      .getPropertyValue("--ink")
      .trim();
    return { bodyMargin, stylesheetCount, hasTwVar, inkVar };
  });

  expect(hasTailwind.stylesheetCount).toBeGreaterThan(0);
  expect(hasTailwind.hasTwVar).toBe("");
  expect(hasTailwind.inkVar.toLowerCase()).toBe("#102949");
  expect(hasTailwind.bodyMargin).toBe("0px");

  issues.assertClean();
});

test("app route /book loads cleanly with Tailwind and security headers", async ({
  page,
  baseURL,
}) => {
  const issues = trackPageIssues(page, new URL(baseURL!).origin);
  const response = await page.goto("/book");

  expect(response).not.toBeNull();
  expect(response!.status()).toBe(200);
  assertSecurityHeaders(response!.headers());

  await expect(
    page.getByRole("heading", { name: "Online booking is not open yet" })
  ).toBeVisible();

  const robotsMeta = page.locator('meta[name="robots"]');
  await expect(robotsMeta).toHaveAttribute("content", /noindex/i);

  const styles = await page.evaluate(() => {
    const bodyStyle = getComputedStyle(document.body);
    const rootStyle = getComputedStyle(document.documentElement);
    return {
      bodyMargin: bodyStyle.margin,
      stylesheetCount: document.styleSheets.length,
      primaryVar: rootStyle.getPropertyValue("--primary").trim(),
      borderVar: rootStyle.getPropertyValue("--border").trim(),
      ringVar: rootStyle.getPropertyValue("--ring").trim(),
      accentVar: rootStyle.getPropertyValue("--accent").trim(),
    };
  });

  expect(styles.stylesheetCount).toBeGreaterThan(0);
  expect(styles.bodyMargin).toBe("0px");
  expect(styles.primaryVar.toLowerCase()).toBe("#102949");
  expect(styles.borderVar.toLowerCase()).toBe("#bdcad5");
  expect(styles.ringVar.toLowerCase()).toBe("#aa490a");
  expect(styles.accentVar.toLowerCase()).toBe("#2256ac");

  issues.assertClean();
});

test("unknown route returns 404 with global not-found page and security headers", async ({
  page,
}) => {
  const response = await page.goto("/does-not-exist");

  expect(response).not.toBeNull();
  expect(response!.status()).toBe(404);
  assertSecurityHeaders(response!.headers());

  await expect(
    page.getByRole("heading", { name: "Page not found" })
  ).toBeVisible();
});

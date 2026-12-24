import { expect, test } from "@playwright/test";

const PAGES = ["/", "/services", "/team", "/fees"];

for (const path of PAGES) {
  test(`${path} describes itself to search engines, AI tools and shared links`, async ({ page, request }) => {
    await page.goto(path);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical!).pathname).toBe(path);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Dwarka/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", await page.title());

    const image = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    const answer = await request.get(new URL(image!).pathname);
    expect(answer.status()).toBe(200);
    expect(answer.headers()["content-type"]).toBe("image/jpeg");

    const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    const clinic = data["@graph"].find((g: { "@id"?: string }) => g["@id"]?.endsWith("/#clinic"));
    expect(clinic).toMatchObject({ name: "The Pause", telephone: "+919560333537", address: { postalCode: "110078" } });
    for (const src of [clinic.logo, ...clinic.image]) {
      expect((await request.get(new URL(src).pathname)).status(), src).toBe(200);
    }
  });
}

test("the questions given to search engines are the ones on the page", async ({ page }) => {
  await page.goto("/");
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  const faq = data["@graph"].find((g: { "@type": string }) => g["@type"] === "FAQPage");
  const shown = await page.locator("#faq details").evaluateAll((all) =>
    all.map((d) => [d.querySelector("summary")!.textContent!.trim(), d.querySelector("p")!.textContent!.trim()])
  );
  expect(faq.mainEntity.map((q: { name: string; acceptedAnswer: { text: string } }) => [q.name, q.acceptedAnswer.text])).toEqual(shown);
});

test("booking, login and staff pages are never offered to search engines", async ({ page, request }) => {
  for (const path of ["/book", "/login"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).not.toMatch(/book|login|account|coordinator|clinician/);
  expect((await request.get("/robots.txt")).status()).toBe(200);
});

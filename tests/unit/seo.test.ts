import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { faqs } from "@/content/faq";
import { confirmed, siteContent, type SiteContent } from "@/content/site";
import { llmsText, pageData, pageMetadata, PUBLIC_PAGES, type PublicPage } from "@/lib/seo";

const pages = Object.keys(PUBLIC_PAGES) as PublicPage[];
const graph = (page: PublicPage, content?: SiteContent) => pageData(page, content)["@graph"] as Record<string, unknown>[];
const ofType = (page: PublicPage, type: string, content?: SiteContent) => graph(page, content).filter((g) => g["@type"] === type);

describe("what search engines and AI tools read", () => {
  it("gives every page its own title, description and address", () => {
    const all = pages.map(pageMetadata);
    expect(new Set(all.map((m) => m.title)).size).toBe(pages.length);
    expect(new Set(all.map((m) => m.description)).size).toBe(pages.length);
    for (const m of all) {
      expect(String(m.title).length).toBeLessThanOrEqual(60);
      expect(String(m.description).length).toBeLessThanOrEqual(175);
      expect(String(m.title) + m.description).toContain("Dwarka");
    }
    expect(all.map((m) => m.alternates?.canonical)).toEqual(["/", "/services", "/team", "/fees"]);
  });

  it("never states a fact that is not confirmed", () => {
    const unsure: SiteContent = {
      ...siteContent,
      team: siteContent.team.map((m) => ({ ...m, name: "Placeholder Person" })),
    };
    const text = pages.map((page) => JSON.stringify(pageData(page, unsure))).join() + llmsText(unsure);
    expect(text).not.toMatch(/Placeholder Person|To be confirmed|unconfirmed|Infinity|NaN|null/);
    expect(text).not.toMatch(/aggregateRating|"review"|openingHours/);
    if (siteContent.services.every((s) => s.feePaise.status === "unconfirmed")) {
      expect(text).not.toMatch(/priceRange|"price"/);
    }
  });

  it("adds therapists and fees once they are confirmed", () => {
    const sure: SiteContent = {
      ...siteContent,
      services: siteContent.services.map((s) => ({ ...s, feePaise: confirmed({ from: 11100, to: 11100 }) })),
      team: [{ ...siteContent.team[0], name: "Made Up", title: confirmed("Example title"), qualifications: confirmed("Example degree") }],
    };
    expect(ofType("team", "Person", sure)).toMatchObject([{ name: "Made Up", jobTitle: "Example title" }]);
    expect(ofType("fees", "Service", sure)[0]).toMatchObject({ offers: { price: 111, priceCurrency: "INR" } });
    expect(ofType("home", "MedicalBusiness", sure)[0]).toMatchObject({ priceRange: "₹111" });
  });

  it("gives the same questions and answers as the homepage", () => {
    const [page] = ofType("home", "FAQPage");
    expect((page.mainEntity as { name: string }[]).map((q) => q.name)).toEqual(faqs.map((f) => f.question));
  });
});

describe("the switch that hides the site", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllEnvs());

  async function load(indexable: string) {
    vi.stubEnv("SITE_INDEXABLE", indexable);
    const [robots, sitemap, llms, config, env] = await Promise.all([
      import("@/app/robots"), import("@/app/sitemap"), import("@/app/llms.txt/route"), import("@/next.config"), import("@/lib/env"),
    ]);
    const rules = await config.default.headers!();
    return {
      robots: robots.default(), sitemap: sitemap.default(), llms: await llms.GET(), defaultRobots: env.defaultRobots,
      hidden: rules.filter((r) => r.headers.some((h) => h.key === "X-Robots-Tag")).map((r) => r.source),
    };
  }

  it("keeps everything out of search until launch", async () => {
    const site = await load("");
    expect(site.defaultRobots).toEqual({ index: false, follow: false });
    expect(site.hidden).toEqual(["/:path*"]);
    expect(site.sitemap).toEqual([]);
    expect(site.robots.sitemap).toBeUndefined();
    expect(site.llms.status).toBe(404);
  });

  it("shows only the public pages after launch", async () => {
    const site = await load("true");
    expect(site.defaultRobots).toEqual({ index: true, follow: true });
    expect(site.sitemap.map((s) => new URL(s.url).pathname)).toEqual(["/", "/services", "/team", "/fees"]);
    expect(String(site.robots.sitemap)).toMatch(/\/sitemap\.xml$/);
    expect(site.llms.status).toBe(200);
    expect(site.hidden).toHaveLength(1);
    for (const area of ["book", "login", "account", "coordinator", "clinician", "api"]) expect(site.hidden[0]).toContain(area);
  });
});

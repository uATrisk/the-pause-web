import { createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import {
  accessLog, activity, booking, bookingEvent, bookingWords, clinicPayment, clinicSetting, consent, emailJob, intake, patientProfile, payment, session, slot, therapist, therapistApplication,
  therapistTopic, topic, user,
} from "../../db/schema";
import { connect } from "../../scripts/connect";
import { addDays, indiaToday } from "../../lib/dates";
import { SERVER_LOG } from "./server-log";

type Role = "patient" | "clinician" | "coordinator";
type Status = "confirmed" | "completed" | "no_show" | "cancelled" | "held";
const HOUR = 3_600_000;

/** One made-up clinic for one test: its own therapist, staff and patients. */
export class World {
  readonly tag = randomBytes(4).toString("hex");
  readonly db: ReturnType<typeof connect>["db"];
  readonly close: () => Promise<void>;
  therapist!: typeof therapist.$inferSelect;
  clinician!: string;
  coordinator!: string;

  constructor() {
    ({ db: this.db, close: this.close } = connect());
  }

  async open() {
    const { rows: [{ name }] } = await this.db.execute<{ name: string }>(sql`select current_database() as name`);
    if (!name.endsWith("_tests")) {
      throw new Error("These tests only run on their own database. Use npm run test:e2e or npm run check.");
    }
    const real = await this.db.select({ id: therapist.id }).from(therapist).where(eq(therapist.isDemo, false)).limit(1);
    if (real.length > 0) {
      throw new Error("The test database has real therapists. The tests stopped and changed nothing.");
    }
    this.clinician = await this.person("clinician");
    this.coordinator = await this.person("coordinator");
    this.therapist = await this.addTherapist("Main", this.clinician);
  }

  email(name: string) {
    return `e2e-${this.tag}-${name}@example.com`;
  }

  async person(role: Role, name: string = role) {
    const [row] = await this.db.insert(user)
      .values({ id: randomUUID(), email: this.email(name), name: "", emailVerified: true, role }).returning();
    return row.id;
  }

  async patient(fullName: string) {
    const id = await this.person("patient", randomBytes(3).toString("hex"));
    await this.db.insert(patientProfile).values({ userId: id, fullName, phone: "+919800000001" });
    return id;
  }

  async addTherapist(name: string, userId: string | null = null) {
    const [row] = await this.db.insert(therapist).values({
      slug: `e2e-${this.tag}-${name.toLowerCase()}`, name: `Test ${name} ${this.tag}`, title: "Made-up test profile",
      qualifications: "Placeholder. Not a real person.", bio: "Only for testing.", languages: ["English"],
      sessionMinutes: 50, feeClinicPaise: 11_100, feeOnlinePaise: 10_100, isDemo: true, published: true, userId,
    }).returning();
    const topics = await this.db.select().from(topic);
    await this.db.insert(therapistTopic).values(topics.map((t) => ({ therapistId: row.id, topicId: t.id })));
    return row;
  }

  async slot(startsAt: Date, format: "clinic" | "online" = "clinic", therapistId = this.therapist.id) {
    const endsAt = new Date(startsAt.getTime() + 50 * 60_000);
    const [row] = await this.db.insert(slot).values({
      therapistId, format, startsAt, endsAt, blockedUntil: new Date(endsAt.getTime() + 15 * 60_000),
    }).returning();
    return row;
  }

  async moveSlot(id: string, startsAt: Date) {
    const endsAt = new Date(startsAt.getTime() + 50 * 60_000);
    await this.db.update(slot).set({ startsAt, endsAt, blockedUntil: new Date(endsAt.getTime() + 15 * 60_000) }).where(eq(slot.id, id));
  }

  async booking(options: {
    startsAt: Date; name?: string; patientId?: string; format?: "clinic" | "online"; status?: Status;
    therapistId?: string; answers?: boolean; words?: string;
    /** Booked by the clinic for someone who called: no payment on the website. */
    unpaid?: boolean;
  }) {
    const { startsAt, name = "Asha Example", format = "clinic", status = "confirmed", answers = false } = options;
    const patientId = options.patientId ?? (await this.patient(name));
    const s = await this.slot(startsAt, format, options.therapistId);
    const [subject] = await this.db.select().from(topic).where(eq(topic.slug, "burnout"));
    const [b] = await this.db.insert(booking).values({
      reference: `TP-E${randomInt(100_000, 999_999)}`, patientId, slotId: s.id, topicId: subject.id, status, patientCity: "Pune",
      holdExpiresAt: status === "held" ? new Date(Date.now() + 10 * 60_000) : null,
    }).returning();
    if (options.words) await this.db.insert(bookingWords).values({ bookingId: b.id, words: options.words });
    if (!options.unpaid) await this.db.insert(payment).values({
      bookingId: b.id, provider: "mock", amountPaise: 11_100, status: status === "held" ? "created" : "paid",
      orderId: `mock_order_${b.id}`, paymentId: status === "held" ? null : `mock_pay_${b.id}`, paidAt: status === "held" ? null : new Date(),
    });
    if (answers) {
      await this.db.insert(intake).values({
        bookingId: b.id, whatBringsYou: SECRET, goals: "", previousSupport: "",
        emergencyContactName: "Secret Contact", emergencyContactPhone: "+919800000099",
      });
    }
    return { ...b, slot: s };
  }

  async views(bookingId: string) {
    return (await this.db.select().from(accessLog)
      .where(and(eq(accessLog.bookingId, bookingId), eq(accessLog.action, "session_viewed")))).length;
  }

  async bookingRow(id: string) {
    const [row] = await this.db.select().from(booking).where(eq(booking.id, id));
    return row;
  }

  /** Gives the browser a login, without spending a real login attempt. */
  async logIn(context: BrowserContext, userId: string, baseURL: string) {
    const token = randomBytes(24).toString("hex");
    await this.db.insert(session).values({ id: randomUUID(), token, userId, expiresAt: new Date(Date.now() + HOUR) });
    const signature = createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(token).digest("base64");
    await context.addCookies([{
      name: "better-auth.session_token", value: encodeURIComponent(`${token}.${signature}`), url: baseURL, httpOnly: true, sameSite: "Lax",
    }]);
  }

  /** One that a test added on the admin page. */
  async therapistNamed(name: string) {
    const [row] = await this.db.select().from(therapist).where(eq(therapist.name, name));
    return row;
  }

  /** Finishes a new therapist's form, as if they had filled it in. */
  async finishApplication(invitedName: string) {
    await this.db.update(therapistApplication).set({
      status: "sent",
      draft: {
        name: invitedName, title: "Made-up test profile", qualifications: "Placeholder. Not a real person.", registration: "", bio: "Only for testing.",
        languages: ["English"], topicSlugs: ["burnout"], sessionMinutes: 50, feeClinicPaise: 11_100, feeOnlinePaise: null, email: this.email("joined"),
      },
    }).where(eq(therapistApplication.invitedName, invitedName));
  }

  /** Removes only what this test made. A page that was still loading can write a last row, so it tries again. */
  async remove(triesLeft = 3): Promise<void> {
    try {
      await this.removeRows();
    } catch (error) {
      if (triesLeft === 0) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await this.remove(triesLeft - 1);
    }
  }

  private async removeRows() {
    const people = (await this.db.select({ id: user.id }).from(user).where(like(user.email, `e2e-${this.tag}-%@example.com`))).map((r) => r.id);
    const therapists = (await this.db.select({ id: therapist.id }).from(therapist).where(like(therapist.slug, `e2e-${this.tag}-%`))).map((r) => r.id);
    const slots = therapists.length ? (await this.db.select({ id: slot.id }).from(slot).where(inArray(slot.therapistId, therapists))).map((r) => r.id) : [];
    const bookings = slots.length ? (await this.db.select({ id: booking.id }).from(booking).where(inArray(booking.slotId, slots))).map((r) => r.id) : [];
    if (bookings.length) {
      for (const table of [accessLog, activity, emailJob, intake, consent, bookingEvent, payment, clinicPayment]) {
        await this.db.delete(table).where(inArray(table.bookingId, bookings));
      }
      await this.db.delete(booking).where(inArray(booking.id, bookings));
    }
    if (slots.length) await this.db.delete(slot).where(inArray(slot.id, slots));
    if (therapists.length) await this.db.delete(therapist).where(inArray(therapist.id, therapists));
    if (people.length) {
      await this.db.delete(therapistApplication).where(inArray(therapistApplication.invitedBy, people));
      await this.db.delete(accessLog).where(or(inArray(accessLog.actorId, people), inArray(accessLog.patientId, people)));
      await this.db.delete(activity).where(or(inArray(activity.actorId, people), inArray(activity.patientId, people)));
      await this.db.update(clinicSetting).set({ updatedBy: null }).where(inArray(clinicSetting.updatedBy, people));
      await this.db.delete(patientProfile).where(inArray(patientProfile.userId, people));
      await this.db.delete(user).where(inArray(user.id, people));
    }
  }
}

export const SECRET = "Secret answer about my week";

/** A time in India, some days from today. */
export function at(days: number, time: string) {
  return new Date(`${addDays(indiaToday(), days)}T${time}:00+05:30`);
}

export const inMinutes = (n: number) => new Date(Math.ceil(Date.now() / 60_000) * 60_000 + n * 60_000);

export const test = base.extend<{ world: World }>({
  // Login attempts are limited per visitor, so each test looks like a different one.
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "X-Forwarded-For": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });
  },
  world: async ({}, provide) => {
    const world = new World();
    try {
      await world.open();
      await provide(world);
    } finally {
      await world.remove();
      await world.close();
    }
  },
});

/** The newest code the server printed for this address. */
export async function loginCode(email: string, notBefore = 0): Promise<string> {
  const pattern = new RegExp(`TEST EMAIL to ${email.replace(/[.+]/g, "\\$&")} ---\\n[^\\n]*\\n\\nYour login code is (\\d{6})`, "g");
  let codes: string[] = [];
  await expect.poll(() => {
    codes = [...readFileSync(SERVER_LOG, "utf8").matchAll(pattern)].map((m) => m[1]);
    return codes.length;
  }).toBeGreaterThan(notBefore);
  return codes[codes.length - 1];
}

/**
 * Playwright prints this into the page itself, because playwright.config.ts turns service workers off in WebKit.
 * No visitor can ever see it. Only this exact line is left out.
 */
const FROM_PLAYWRIGHT = "Service Worker registration blocked by Playwright";

/** Everything the page printed, asked for or got back from this site. */
export function record(page: Page) {
  const seen = { console: [] as string[], urls: [] as string[], bodies: [] as Promise<string>[], photosGone: [] as string[] };
  page.on("console", (m) => {
    if (m.text() === FROM_PLAYWRIGHT) return;
    // Booking lists every therapist, also those of the tests that run beside this one, and they come and go.
    const { url } = m.location();
    if (m.text().includes("404") && url.includes("/therapist-photos/")) seen.photosGone.push(url);
    else seen.console.push(m.text());
  });
  page.on("pageerror", (e) => seen.console.push(`page error: ${e.message}`));
  page.on("request", (r) => seen.urls.push(r.url()));
  page.on("response", (r) => {
    const type = r.headers()["content-type"] ?? "";
    if (/html|json|x-component|text\/plain/.test(type)) seen.bodies.push(r.text().catch(() => ""));
  });
  return seen;
}

export async function noSidewaysScroll(page: Page, widths: number[]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `sideways scroll at ${width}px on ${new URL(page.url()).pathname}`).toBeLessThanOrEqual(0);
  }
}

export { expect };

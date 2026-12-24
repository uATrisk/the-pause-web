import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { therapist } from "../../db/schema";
import { addDays, indiaToday, longDay } from "../../lib/dates";
import { expect, test, type World } from "./world";

// Every therapist made here is a test profile, and its name gives an address that the clean-up finds.
const nameOf = (world: World) => `E2E ${world.tag} Added`;

async function fillProfile(page: Page, name: string) {
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Job title").fill("Made-up test profile");
  await page.getByLabel("Qualifications").fill("Placeholder. Not a real person.");
  await page.getByLabel("About").fill("Only for testing.");
  await page.getByLabel("Languages").fill("English, Hindi");
  await page.getByRole("checkbox", { name: "Burnout" }).check({ force: true });
  await page.getByLabel("Minutes").fill("50");
  await page.getByLabel("Clinic ₹").fill("1,250");
  await page.getByLabel("Online ₹").fill("101");
}

const PLACES = { "Admin": "/coordinator", "My schedule": "/clinician", "My profile": "/account" };

async function openArea(page: Page, name: keyof typeof PLACES) {
  await page.getByRole("button", { name: "My account" }).click();
  await page.locator("#account-menu").getByRole("link", { name }).click();
  await expect(page).toHaveURL(PLACES[name]);
}

test("one login runs the whole clinic: add a therapist, add a time, book it, pay, add the link, see the session", async ({ page, world, context, baseURL }) => {
  const name = nameOf(world);
  const day = addDays(indiaToday(), 3);
  page.on("dialog", (d) => void d.accept()); // the pretend payment window
  await page.setViewportSize({ width: 390, height: 844 });
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto("/admin");
  await expect(page).toHaveURL("/coordinator");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Therapists" }).click();
  await page.getByRole("link", { name: "Add a therapist" }).click();

  await page.getByRole("button", { name: "Add therapist" }).click();
  await expect(page.getByText("Type the therapist's name.")).toBeVisible();
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
  await expect(page.getByText("Choose at least one topic.")).toBeVisible();
  await fillProfile(page, name);
  await page.getByLabel("Photo file").setInputFiles("AGENTS.md");
  await expect(page.getByText("could not be read as a photo")).toBeVisible();
  await page.getByLabel("Photo file").setInputFiles("public/home/sun.webp");
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();
  await page.getByRole("checkbox", { name: /^Test profile/ }).check();
  await page.getByRole("button", { name: "Add therapist" }).click();

  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByRole("switch", { name: "On the website" })).not.toBeChecked();
  await expect(page.getByRole("link", { name: /Profile and fees/ })).toContainText("₹1,250 / ₹101");
  const added = await world.therapistNamed(name);
  expect(added).toMatchObject({ slug: `e2e-${world.tag}-added`, isDemo: true, published: false });
  // Nobody else can see the photo before the profile is on the website.
  expect((await fetch(`${baseURL}${added.photoUrl}`)).status).toBe(404);
  const mine = await page.request.get(added.photoUrl!);
  expect(mine.headers()).toMatchObject({ "content-type": "image/jpeg", "cache-control": "private, no-store" });

  await page.getByRole("button", { name: /^Login/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Save login" }).click();
  await expect(dialog.getByText("Type a full email address")).toBeVisible();
  await dialog.getByRole("button", { name: "Use my email" }).click();
  await dialog.getByRole("button", { name: "Save login" }).click();
  await expect(page.getByText("Login saved.")).toBeVisible();

  await page.goto(`/coordinator/therapists/${added.id}?week=${day}`);
  await page.getByRole("button", { name: `Add a time on ${longDay(day)}` }).click();
  await dialog.getByRole("radio", { name: "Online" }).check();
  await dialog.getByLabel("Start time 1").fill("19:00");
  await dialog.getByRole("button", { name: "Save times" }).click();
  await expect(page.getByText("1 time added.")).toBeVisible();
  // The page refreshes itself after saving. Safari stops the next page load if that is still running.
  await expect(page.getByRole("button", { name: /^Change .*7:00 pm/ })).toBeVisible();

  const shown = page.getByRole("switch", { name: "On the website" });
  await expect(shown).not.toBeChecked();
  await shown.click();
  await dialog.getByRole("button", { name: "Put on the website" }).click();
  await expect(shown).toBeChecked();
  await expect.poll(async () => (await fetch(`${baseURL}${added.photoUrl}`)).status).toBe(200);

  await openArea(page, "My profile");
  await expect(page).toHaveURL("/account");
  await page.goto("/book");
  const next = () => page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("radio", { name: "Burnout" }).check();
  await next();
  await page.getByRole("radio", { name: new RegExp(name) }).check();
  await next();
  await page.getByRole("radio", { name: /^Online/ }).check();
  await page.getByRole("radio", { name: "7:00 pm" }).check({ force: true });
  await next();
  await page.getByRole("checkbox").check();
  await next();
  await page.getByLabel("Full name").fill("Asha Admin");
  await page.getByLabel("Mobile number").fill("9800000002");
  await page.getByLabel("City you are in now").fill("Pune");
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await next();
  await page.getByRole("button", { name: "Pay ₹101" }).click();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();

  await openArea(page, "Admin");
  await expect(page).toHaveURL("/coordinator");
  const todo = page.getByRole("region", { name: /Needs action/ });
  await todo.getByRole("listitem").filter({ hasText: "Asha Admin" }).filter({ hasText: name }).getByRole("link").click();
  await page.getByRole("textbox", { name: "Link" }).fill(`https://meet.example.com/${world.tag}`);
  await page.getByRole("button", { name: "Save link" }).click();
  await expect(page.getByRole("button", { name: "Change link" })).toBeVisible();

  await openArea(page, "My schedule");
  await expect(page).toHaveURL("/clinician");
  await expect(page.getByRole("main").getByText("Asha Admin").first()).toBeVisible();
  await page.goto("/account");
  await expect(page.getByRole("main").getByText(name).first()).toBeVisible();
});

test("the admin changes a profile, then takes the therapist off the website and removes the login", async ({ page, world, context, baseURL }) => {
  const other = await world.addTherapist("Other", await world.person("clinician", "other"));
  await world.booking({ startsAt: new Date(Date.now() + 50 * 3_600_000), therapistId: other.id });
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto("/coordinator/therapists");
  await page.getByRole("link", { name: other.name }).click();
  await page.getByRole("link", { name: /Profile and fees/ }).click();
  await expect(page.getByLabel("Clinic ₹")).toHaveValue("111");
  await page.getByLabel("Clinic ₹").fill("");
  await page.getByLabel("Online ₹").fill("222");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("link", { name: /Profile and fees/ })).toHaveText("Profile and fees ₹222 ");

  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /^Login/ }).click();
  await dialog.getByLabel("Email").fill(world.email("clinician"));
  await dialog.getByRole("button", { name: "Save login" }).click();
  await expect(dialog.getByText(`already the login of ${world.therapist.name}`)).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("switch", { name: "On the website" }).click();
  await expect(dialog.getByText("1 booked session")).toBeVisible();
  await dialog.getByRole("button", { name: "Take off the website" }).click();
  await expect(page.getByRole("switch", { name: "On the website" })).not.toBeChecked();
  await page.getByRole("button", { name: /^Login/ }).click();
  await dialog.getByRole("button", { name: "Remove login" }).click();
  await dialog.getByRole("button", { name: "Remove login" }).click();
  await expect(page.getByText("Login removed.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Login/ })).toContainText("None yet");
  const [row] = await world.db.select().from(therapist).where(eq(therapist.id, other.id));
  expect(row).toMatchObject({ published: false, userId: null, feeClinicPaise: null, feeOnlinePaise: 22_200 });
  expect((await page.request.get(`/api/slots?therapist=${other.slug}`)).status()).toBe(404);
});

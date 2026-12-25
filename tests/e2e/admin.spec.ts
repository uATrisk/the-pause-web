import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { therapist } from "../../db/schema";
import { addDays, indiaToday } from "../../lib/dates";
import { expect, noSidewaysScroll, test, type World } from "./world";

// Every therapist made here is a test profile, and its name gives an address that the clean-up finds.
const nameOf = (world: World) => `E2E ${world.tag} Added`;

async function fillProfile(page: Page, name: string) {
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Job title").fill("Made-up test profile");
  await page.getByLabel("Qualifications").fill("Placeholder. Not a real person.");
  await page.getByLabel("About").fill("Only for testing.");
  await page.getByRole("checkbox", { name: "Hindi" }).check({ force: true });
  // Typed without a thought for how it looks, and not even added.
  await page.getByLabel("Another language").fill("english");
  await page.getByRole("checkbox", { name: "Burnout" }).check({ force: true });
  await page.getByLabel("Minutes").fill("50");
  await page.getByLabel("Clinic ₹").fill("1,250");
  await page.getByLabel("Online ₹").fill("101");
}

const PLACES = { "Admin": "/coordinator", "My schedule": "/clinician", "My profile": "/account" };

/** Makes a private link on the Therapists page. */
async function invite(page: Page, name: string) {
  await page.goto("/coordinator/therapists");
  await page.getByRole("button", { name: "Invite a therapist" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Therapist’s name").fill(name);
  await dialog.getByRole("button", { name: "Make the link" }).click();
  const link = await dialog.getByLabel("Private link").inputValue();
  // The list behind the pop-up refreshes itself. Safari stops the next page load if that is still running.
  await expect(page.locator("li", { hasText: name })).toContainText("Not started yet");
  return link;
}

/** Our team is built ahead. Without this it would still show the profile, and its photo, after the test has removed them. */
async function takeOff(page: Page, id: string) {
  await page.goto(`/coordinator/therapists/${id}`);
  const shown = page.getByRole("switch", { name: "On the website" });
  await shown.click();
  await page.getByRole("dialog").getByRole("button", { name: "Take off the website" }).click();
  await expect(shown).not.toBeChecked();
}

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
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "More" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Therapists" }).click();
  await page.getByRole("link", { name: "Add one yourself" }).click();

  await page.getByRole("button", { name: "Add therapist" }).click();
  await expect(page.getByText("Type the therapist’s name.")).toBeVisible();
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
  await page.getByRole("button", { name: "Add times" }).click();
  await dialog.getByRole("radio", { name: "Online" }).check();
  await dialog.getByLabel("Start time 1").selectOption("19:00");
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
  const next = () => page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("checkbox", { name: "Burnout" }).check();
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
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await next();
  await page.getByRole("button", { name: "Pay ₹101" }).click();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();

  await openArea(page, "Admin");
  await expect(page).toHaveURL("/coordinator");
  const todo = page.getByRole("region", { name: "To do" });
  await todo.getByRole("button", { name: /things? to do$/ }).click(); // on a phone it is one line first
  await todo.getByRole("listitem").filter({ hasText: "Asha Admin" }).filter({ hasText: name }).getByRole("link").click();
  await page.getByRole("textbox", { name: "Link" }).fill(`https://meet.example.com/${world.tag}`);
  await page.getByRole("button", { name: "Save link" }).click();
  await expect(page.getByRole("button", { name: "Change link" })).toBeVisible();

  await openArea(page, "My schedule");
  await expect(page).toHaveURL("/clinician");
  await expect(page.getByRole("main").getByText("Asha Admin").first()).toBeVisible();
  await page.goto("/account");
  await expect(page.getByRole("main").getByText(name).first()).toBeVisible();
  await takeOff(page, added.id);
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

test("a new therapist fills in a private form, and the admin changes and approves it", async ({ page, world, context, browser, baseURL }) => {
  const name = nameOf(world);
  await world.logIn(context, world.coordinator, baseURL!);
  const link = await invite(page, name);
  const dialog = page.getByRole("dialog");
  expect(link).toMatch(new RegExp(`^${baseURL}/join/[\\w-]{43}$`));
  await expect(dialog.getByRole("link", { name: "Send on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: `Send link, ${name}` })).toBeVisible();

  // The therapist, on a phone and without a login.
  const own = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  let tab = await own.newPage();
  const response = await tab.goto(link);
  expect(response!.headers()).toMatchObject({ "referrer-policy": "no-referrer", "x-robots-tag": "noindex, nofollow" });
  expect(response!.headers()["cache-control"]).toContain("no-store");
  const next = () => tab.getByRole("button", { name: "Save and continue" }).click();
  await expect(tab.getByLabel("Name", { exact: true })).toHaveValue(name);
  await next();
  await expect(tab.getByText("Type a job title.")).toBeVisible();
  await expect(tab.getByLabel("Job title")).toBeFocused();
  await tab.getByLabel("Photo file").setInputFiles("public/home/sun.webp");
  await tab.getByLabel("Job title").fill("Made-up test profile");
  await next();
  await expect(tab.getByRole("heading", { name: "Your training" })).toBeFocused();
  await tab.close();

  // Another day, with the same link: it opens where they stopped, and going back shows what they wrote.
  tab = await own.newPage();
  await tab.goto(link);
  await expect(tab.getByRole("heading", { name: "Your training" })).toBeVisible();
  await expect(tab.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await tab.getByRole("button", { name: "Back" }).click();
  await expect(tab.getByLabel("Job title")).toHaveValue("Made-up test profile");
  await expect(tab.getByRole("button", { name: "Change photo" })).toBeVisible();
  await noSidewaysScroll(tab, [320, 390, 1280]);
  await tab.setViewportSize({ width: 390, height: 844 });
  await next();
  await tab.getByLabel("Qualifications").fill("Placeholder. Not a real person.");
  const languages = tab.getByRole("group", { name: "Languages you work in" });
  await languages.getByRole("checkbox", { name: "Hindi" }).check({ force: true });
  await languages.getByLabel("Another language").fill("french,english");
  await languages.getByRole("button", { name: "Add" }).click();
  await expect(languages.getByRole("checkbox", { name: "French" })).toBeChecked();
  await next();
  // The phone's own Back button stays in the form.
  await expect(tab.getByRole("heading", { name: "How you help" })).toBeFocused();
  await tab.goBack();
  for (const name of ["English", "Hindi", "French"]) await expect(languages.getByRole("checkbox", { name })).toBeChecked();
  await expect(languages.getByRole("checkbox", { name: "Tamil" })).not.toBeChecked();
  await next();
  await tab.getByRole("checkbox", { name: "Burnout" }).check({ force: true });
  await tab.getByLabel("A few lines about you").fill("Only for testing.");
  await next();
  await tab.getByLabel("Minutes").fill("50");
  await tab.getByLabel("Clinic ₹").fill("1,250");
  await tab.getByRole("button", { name: "Send to the clinic" }).click();
  await expect(tab.getByText("Type a full email address")).toBeVisible();
  await tab.getByLabel("Your email").fill(world.email("joined"));
  const { violations } = await new AxeBuilder({ page: tab }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  await tab.getByRole("button", { name: "Send to the clinic" }).click();
  await expect(tab.getByRole("heading", { name: "Thank you" })).toBeVisible();

  // The admin finds it, changes the title and approves it.
  await page.goto("/coordinator");
  await page.getByRole("region", { name: "To do" }).getByRole("link", { name }).click();
  // Everything can be read at once. The boxes come only when something should change.
  const main = page.getByRole("main");
  for (const text of ["Only for testing.", "English, Hindi, French", "Burnout", "50 minutes, ₹1,250", world.email("joined")]) {
    await expect(main.getByText(text, { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Change something" }).click();
  await expect(page.getByLabel("Login email")).toHaveValue(world.email("joined"));
  await noSidewaysScroll(page, [390, 1280]);
  const found = await new AxeBuilder({ page }).analyze();
  expect(found.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  await page.getByLabel("Job title").fill("Changed by the admin");
  await page.getByRole("checkbox", { name: /^Test profile/ }).check();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("switch", { name: "On the website" })).not.toBeChecked();
  await expect(page.getByRole("button", { name: /^Login/ })).toContainText(world.email("joined"));
  expect(await world.therapistNamed(name)).toMatchObject({ title: "Changed by the admin", isDemo: true, published: false, photoUrl: expect.any(String) });

  // The page says what is still missing, and each step is done right there.
  const steps = page.getByRole("region", { name: "Still to do" });
  await expect(steps.getByRole("listitem")).toHaveText(["Put on the website", "Add free times", "Login set, done"]);
  await steps.getByRole("button", { name: "Put on the website" }).click();
  await expect(dialog.getByText("marked as a test")).toBeVisible();
  await dialog.getByRole("button", { name: "Put on the website" }).click();
  await expect(steps.getByRole("listitem").first()).toHaveText("On the website, done");
  await steps.getByRole("button", { name: "Add free times" }).click();
  await dialog.getByLabel("Start time 1").selectOption("19:00");
  await dialog.getByRole("button", { name: "Save times" }).click();
  await expect(page.getByText("1 time added.")).toBeVisible();
  await expect(steps).toHaveCount(0);

  // A profile can be made real later. That hides every test profile, so this test only looks.
  const testSwitch = page.getByRole("switch", { name: "Test profile" });
  await expect(testSwitch).toBeChecked();
  await testSwitch.click();
  await expect(dialog.getByText("The test profiles will be hidden.")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(testSwitch).toBeChecked();

  // Patients see it on Our team, marked as a test. Its made-up fee is not shown as the clinic's.
  await page.getByRole("link", { name: "See it as a patient" }).click();
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name }) });
  await expect(card).toContainText("Test profile, not a real person");
  await expect(card).toBeInViewport();
  for (const path of ["/services", "/fees"]) expect(await (await page.request.get(path)).text()).not.toContain("₹1,250");

  await tab.goto(link);
  await expect(tab.getByRole("heading", { name: "You’re approved" })).toBeVisible();
  await expect(tab.getByRole("main").getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  await own.close();
  await takeOff(page, (await world.therapistNamed(name)).id);
});

test("the admin sends a therapist's form back, then declines it", async ({ page, world, context, browser, baseURL }) => {
  const name = nameOf(world);
  await world.logIn(context, world.coordinator, baseURL!);
  const link = await invite(page, name);
  await world.finishApplication(name);
  await page.goto("/coordinator/therapists");
  const check = page.getByRole("link", { name: `Check ${name}’s form` });
  await check.click();
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Ask for a change" }).click();
  await dialog.getByLabel(`What should ${name} change?`).fill("Please add your registration number.");
  await dialog.getByRole("button", { name: "Open the form again" }).click();
  await expect(dialog.getByLabel("Private link")).toHaveValue(link);

  const own = await browser.newContext({ baseURL });
  const tab = await own.newPage();
  await tab.goto(link);
  await expect(tab.getByText("Please add your registration number.")).toBeVisible();
  for (let i = 0; i < 3; i++) await tab.getByRole("button", { name: "Save and continue" }).click();
  await tab.getByRole("button", { name: "Send to the clinic" }).click();
  await expect(tab.getByRole("heading", { name: "Thank you" })).toBeVisible();

  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL("/coordinator/therapists");
  await check.click();
  await page.getByRole("button", { name: "Decline" }).click();
  await dialog.getByRole("button", { name: "Decline" }).click();
  await expect(page).toHaveURL("/coordinator/therapists");
  await expect(check).toHaveCount(0);
  await tab.goto(link);
  await expect(tab.getByRole("heading", { name: "This link has stopped working" })).toBeVisible();
  await own.close();
});

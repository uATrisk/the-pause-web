import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { at, expect, inMinutes, noSidewaysScroll, record, SECRET, test, type World } from "./world";
import { addDays, indiaDate, indiaToday, longDay } from "../../lib/dates";

const TOPIC = "Burnout";

test("today shows the day's bookings and what needs action", async ({ page, world, context, baseURL }) => {
  await world.booking({ startsAt: at(0, "23:00"), name: "Asha Today" });
  await world.booking({ startsAt: at(1, "19:00"), name: "Bina Tomorrow", format: "online" });
  await world.booking({ startsAt: at(-2, "19:00"), name: "Chitra Past" });
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto("/coordinator");
  const list = page.getByRole("region", { name: /^Bookings on/ });
  await expect(list.getByRole("listitem").filter({ hasText: "Asha Today" })).toContainText("Paid, ₹111");
  const todo = page.getByRole("region", { name: "To do" });
  await expect(todo.getByRole("listitem").filter({ hasText: "Bina Tomorrow" })).toContainText("Add the session link");
  await expect(todo.getByRole("listitem").filter({ hasText: "Chitra Past" })).toContainText("Record what happened");
  await page.getByRole("link", { name: "Next day" }).click();
  await expect(list.getByRole("link", { name: "Bina Tomorrow" })).toBeVisible();
  await page.getByLabel("Choose a day").fill(addDays(indiaToday(), -2));
  await expect(list.getByRole("link", { name: "Chitra Past" })).toBeVisible();
  await page.getByRole("link", { name: "Back to today" }).click();
  await expect(list.getByRole("link", { name: "Asha Today" })).toBeVisible();
});

test("a free time on Today is booked with one tap, on a laptop and on a phone", async ({ page, world, context, baseURL }) => {
  const day = addDays(indiaToday(), 1);
  const words = `, ${longDay(day)}, ${world.therapist.name}`;
  await world.slot(at(1, "19:00"), "clinic");
  await world.slot(at(1, "20:30"), "clinic");
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto("/coordinator");
  await page.getByRole("navigation", { name: "Days" }).getByRole("link", { name: longDay(day) }).click();
  await expect(page).toHaveURL(`/coordinator?day=${day}`);
  const book = page.getByRole("region", { name: `Bookings on ${longDay(day)}` });
  const dialog = page.getByRole("dialog");
  const fill = async (name: string) => {
    await dialog.getByLabel("Patient’s name").fill(name);
    await dialog.getByLabel("Mobile number").fill("98765 43210");
    await dialog.getByLabel("Email").fill(world.email("caller"));
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Book", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  };
  await book.getByRole("button", { name: new RegExp(`^Book 7:00 pm.*${words}`) }).click();
  await fill("Cara Caller");
  await expect(book.getByRole("listitem").filter({ hasText: "Cara Caller" })).toContainText("Not paid");
  await expect(book.getByRole("button", { name: new RegExp(`^Book 7:00 pm.*${words}`) })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "New booking" }).click();
  await dialog.getByRole("radio").last().waitFor();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(book.getByRole("listitem").filter({ hasText: "Cara Caller" })).toContainText(world.therapist.name);
  await book.getByRole("link", { name: /free times? on this day$/ }).click();
  await expect(page).toHaveURL(`/coordinator/availability?week=${day}`);
});

test("bookings can be searched and filtered, and names stay out of the address", async ({ page, world, context, baseURL }) => {
  const other = await world.addTherapist("Other");
  const asha = await world.booking({ startsAt: at(2, "19:00"), name: `Asha ${world.tag}` });
  await world.booking({ startsAt: at(3, "19:00"), name: `Bina ${world.tag}`, therapistId: other.id });
  await world.booking({ startsAt: at(4, "19:00"), name: `Chitra ${world.tag}`, status: "cancelled" });
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto("/coordinator/bookings");
  const names = page.getByRole("main").getByRole("link");
  const search = page.getByLabel("Patient name or reference");
  await search.fill(world.tag);
  await expect(names).toHaveCount(3);
  await search.fill(asha.reference.toLowerCase());
  await expect(names).toHaveText([`Asha ${world.tag}`]);
  await search.fill(world.tag);
  await page.getByLabel("Therapist").selectOption({ label: other.name });
  await expect(names).toHaveText([`Bina ${world.tag}`]);
  await page.getByLabel("Therapist").selectOption("");
  await page.getByLabel("Status").selectOption({ label: "Cancelled" });
  await expect(names).toHaveText([`Chitra ${world.tag}`]);
  expect(page.url()).not.toContain(world.tag);

  // A new date shows at once. The other end moves along when the days would be too many or the wrong way round.
  const today = indiaToday();
  const from = page.getByLabel("From", { exact: true });
  const to = page.getByLabel("To", { exact: true });
  await to.fill(addDays(today, 90));
  await expect(page).toHaveURL(`/coordinator/bookings?from=${addDays(today, 53)}&to=${addDays(today, 90)}`);
  await expect(from).toHaveValue(addDays(today, 53));
  await from.fill(addDays(today, 80));
  await expect(page).toHaveURL(`/coordinator/bookings?from=${addDays(today, 80)}&to=${addDays(today, 90)}`);
  await from.fill(addDays(today, 100));
  await expect(page).toHaveURL(`/coordinator/bookings?from=${addDays(today, 100)}&to=${addDays(today, 110)}`);
  await expect(page.getByText("No booking matches")).toBeVisible();
  await expect(search).toHaveValue(world.tag);
});

test("the coordinator adds a session link, and each link is used once", async ({ page, world, context, baseURL }) => {
  const first = await world.booking({ startsAt: at(2, "19:00"), format: "online" });
  const second = await world.booking({ startsAt: at(3, "19:00"), format: "online" });
  await world.logIn(context, world.coordinator, baseURL!);
  const link = `https://meet.example.com/${world.tag}`;
  await page.goto(`/coordinator/bookings/${first.id}`);
  await page.getByRole("textbox", { name: "Link" }).fill("http://not-safe.example.com");
  await page.getByRole("button", { name: "Save link" }).click();
  await expect(page.getByText("starts with https://")).toBeVisible();
  await page.getByRole("textbox", { name: "Link" }).fill(link);
  await page.getByRole("button", { name: "Save link" }).click();
  await expect(page.getByText("The link is saved.")).toBeVisible();
  // The page refreshes itself after saving. Safari stops the next page load if that is still running.
  await expect(page.getByRole("button", { name: "Change link" })).toBeVisible();
  await page.goto(`/coordinator/bookings/${second.id}`);
  await page.getByRole("textbox", { name: "Link" }).fill(link);
  await page.getByRole("button", { name: "Save link" }).click();
  await expect(page.getByText("Another booking uses this link")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Link" })).toHaveValue(link);
});

test("the coordinator moves a booking, then cancels it without a refund", async ({ page, world, context, baseURL }) => {
  const b = await world.booking({ startsAt: at(2, "19:00"), name: "Asha Example", answers: true });
  await world.slot(at(3, "20:15"), "clinic");
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto(`/coordinator/bookings/${b.id}`);
  await expect(page.getByRole("link", { name: "+91 98000 00001" })).toHaveAttribute("href", "tel:+919800000001");
  await expect(page.getByText("Answered", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Completed|Did not attend)$/ })).toHaveCount(0); // only after the session starts
  await page.getByRole("button", { name: "Move to another time" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: "8:15 pm" }).check({ force: true });
  await dialog.getByRole("button", { name: "Move session" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Moved to/ })).toBeVisible();
  await expect(page.getByText("8:15 pm to 9:05 pm")).toBeVisible();

  await page.getByRole("button", { name: "Cancel booking" }).click();
  await expect(dialog.getByRole("button", { name: "Cancel booking" })).toBeDisabled();
  await dialog.getByRole("radio", { name: "Yes, refund ₹111" }).check();
  await expect(dialog.getByRole("button", { name: "Cancel and refund ₹111" })).toBeEnabled();
  await dialog.getByRole("radio", { name: "No refund" }).check();
  await expect(dialog.getByRole("button", { name: "Cancel and refund ₹111" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel without refund" }).click();
  await expect(page.getByText("Cancelled. No money was returned.")).toBeVisible();
  await expect(page.getByText("Paid, ₹111")).toBeVisible();
  expect((await world.bookingRow(b.id)).status).toBe("cancelled");
});

test("the coordinator records an outcome, but not too early", async ({ page, world, context, baseURL }) => {
  const b = await world.booking({ startsAt: inMinutes(-60) });
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto(`/coordinator/bookings/${b.id}`);
  await world.moveSlot(b.slotId, at(2, "19:00"));
  await page.getByRole("button", { name: "Did not attend" }).click();
  await expect(page.getByText("The session has not started yet")).toBeVisible();
  await world.moveSlot(b.slotId, inMinutes(-60));
  await page.getByRole("button", { name: "Did not attend" }).click();
  await expect(page.getByText(/Recorded as/)).toBeVisible();
  expect((await world.bookingRow(b.id)).status).toBe("no_show");
});

test("the coordinator can open an old booking from the list", async ({ page, world, context, baseURL }) => {
  const day = addDays(indiaToday(), -100);
  const b = await world.booking({ startsAt: at(-100, "19:00"), name: "Dina Old" });
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto(`/coordinator/bookings?from=${day}&to=${day}`);
  await page.getByRole("link", { name: "Dina Old" }).click();
  await expect(page.getByRole("heading", { name: "Dina Old" })).toBeVisible();
  await expect(page.getByRole("main").getByText(b.reference)).toBeVisible();
});

test("the coordinator adds times, hears about an overlap and removes a time", async ({ page, world, context, baseURL }) => {
  const day = addDays(indiaToday(), 7);
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto(`/coordinator/availability?week=${day}`);
  await page.getByRole("combobox", { name: "Therapist" }).selectOption({ label: world.therapist.name });
  await page.getByRole("button", { name: "Add times" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: "Online" }).check();
  await dialog.getByLabel("Date").fill(day);
  await dialog.getByLabel("Start time 1").selectOption("19:00");
  await dialog.getByRole("button", { name: "Add another time" }).click();
  await expect(dialog.getByLabel("Start time 2", { exact: true })).toHaveValue("20:05"); // the next one that fits
  await dialog.getByLabel("Start time 2", { exact: true }).selectOption("19:30");
  await dialog.getByRole("button", { name: "Save times" }).click();
  await expect(dialog.getByText("at least 65 minutes apart")).toBeVisible();
  await expect(dialog.getByLabel("Start time 2", { exact: true })).toHaveValue("19:30");
  await dialog.getByLabel("Start time 2", { exact: true }).selectOption("20:15");
  await dialog.getByRole("button", { name: "Save times" }).click();
  await expect(page.getByText("2 times added")).toBeVisible();
  const week = page.getByRole("region", { name: world.therapist.name });
  const times = week.getByRole("button", { name: /^Change / });
  await expect(times).toHaveCount(2);
  await week.getByRole("button", { name: /^Change .*8:15 pm Online/ }).click();
  await dialog.getByRole("button", { name: "Remove time" }).click();
  await expect(page.getByText(/^Removed/)).toBeVisible();
  await expect(times).toHaveCount(1);
});

test("a tap on a day adds a time to that day, for that therapist, without moving the list", async ({ page, world, context, baseURL }) => {
  const from = addDays(indiaToday(), 9);
  const day = addDays(from, 4);
  await page.setViewportSize({ width: 390, height: 844 });
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto(`/coordinator/availability?week=${from}&who=${world.therapist.id}`);
  const week = page.getByRole("region", { name: world.therapist.name });
  const row = week.getByRole("button", { name: `Add a time on ${longDay(day)}` });
  await expect(week.getByRole("button", { name: /^Add a time on/ })).toHaveCount(7);
  await row.scrollIntoViewIfNeeded();
  const before = await row.boundingBox();
  await row.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Date")).toHaveValue(day);
  await expect(dialog.getByLabel("Therapist")).toHaveValue(world.therapist.id);
  await dialog.getByLabel("Start time 1").selectOption("18:00");
  await dialog.getByRole("button", { name: "Save times" }).click();
  await expect(dialog).toBeHidden();
  await expect(week.getByRole("button", { name: new RegExp(`^Change ${longDay(day)}, 6:00 pm`) })).toBeVisible();
  expect(Math.abs((await row.boundingBox())!.y - before!.y)).toBeLessThan(2);
});

test("a therapist adds, changes and removes their own times, and the admin sees them with the bookings", async ({ page, world, context, browser, baseURL }) => {
  const day = addDays(indiaToday(), 8);
  const other = await world.addTherapist("Other");
  await world.slot(at(8, "10:00"), "clinic", other.id);
  const booked = await world.booking({ startsAt: at(8, "16:00"), name: "Asha Example" });
  await page.setViewportSize({ width: 390, height: 844 });
  await world.logIn(context, world.clinician, baseURL!);
  await page.goto("/clinician");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "My times" }).click();
  await expect(page.getByRole("heading", { name: "My times" })).toBeVisible();
  await page.getByLabel("Choose a week").fill(day);
  const times = page.getByRole("main").getByRole("button", { name: /^Change / });
  await expect(page.getByRole("link", { name: /4:00 pm.*Asha Example/ })).toBeVisible();
  await expect(times).toHaveCount(0); // the other therapist's time is not here

  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Add times" }).click();
  await expect(dialog.getByLabel("Date")).toHaveValue(day);
  await dialog.getByLabel("Start time 1").selectOption("18:00");
  await dialog.getByLabel("Repeat").selectOption({ label: "Every week, 4 weeks" });
  await dialog.getByRole("button", { name: "Save times" }).click();
  await expect(page.getByText("4 times added.")).toBeVisible();
  await page.getByRole("button", { name: /^Change .*6:00 pm/ }).click();
  await dialog.getByLabel("Time").selectOption("16:30");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("too close to another time")).toBeVisible();
  await dialog.getByLabel("Time").selectOption("19:15");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Time changed.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Change .*7:15 pm/ })).toBeVisible();
  await expect(times).toHaveCount(1);

  const admin = await browser.newContext({ baseURL });
  await world.logIn(admin, world.coordinator, baseURL!);
  const desk = await admin.newPage();
  await desk.goto(`/coordinator/therapists/${world.therapist.id}?week=${day}`);
  await desk.getByRole("button", { name: /^Change .*7:15 pm/ }).click();
  await desk.getByRole("dialog").getByRole("button", { name: "Remove time" }).click();
  await expect(desk.getByText(/^Removed/)).toBeVisible();
  await desk.getByRole("link", { name: /4:00 pm.*Asha Example/ }).click();
  await expect(desk).toHaveURL(`/coordinator/bookings/${booked.id}`);
  await admin.close();

  await page.getByRole("link", { name: /4:00 pm.*Asha Example/ }).click();
  await expect(page).toHaveURL(`/clinician/sessions/${booked.id}`);
});

test("the clinic books for someone who called, and the therapist adds the session link", async ({ page, world, context, browser, baseURL }) => {
  const day = addDays(indiaToday(), 6);
  await world.slot(at(6, "19:00"), "online");
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto(`/coordinator/therapists/${world.therapist.id}?week=${day}`);
  await page.getByRole("button", { name: /^Change .*7:00 pm/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Book it for a patient" }).click();
  await dialog.getByLabel("Patient’s name").fill("Cara Caller");
  await dialog.getByLabel("Mobile number").fill("98765 43210");
  await dialog.getByLabel("Email").fill(world.email("caller"));
  await dialog.getByRole("radio", { name: "Audio only" }).check();
  await dialog.getByRole("button", { name: "Book", exact: true }).click();
  await expect(dialog.getByText("Ask the patient first.")).toBeVisible();
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Book", exact: true }).click();
  await expect(page.getByText("Booked for Cara Caller.")).toBeVisible();
  await page.getByRole("link", { name: /7:00 pm.*Cara Caller/ }).click();
  await expect(page.getByText("No payment", { exact: true })).toBeVisible();
  await expect(page.getByText("Online, audio only")).toBeVisible();
  const id = page.url().split("/").pop()!;

  const own = await browser.newContext({ baseURL });
  await world.logIn(own, world.clinician, baseURL!);
  const tab = await own.newPage();
  await tab.goto(`/clinician/sessions/${id}`);
  await tab.getByRole("textbox", { name: "Link" }).fill(`https://meet.example.com/${world.tag}`);
  await tab.getByRole("button", { name: "Save link" }).click();
  await expect(tab.getByRole("link", { name: "Open session link" })).toHaveAttribute("href", `https://meet.example.com/${world.tag}`);
  expect(await world.views(id)).toBe(1); // saving the link does not open the private answers again
  await own.close();
});

test("the coordinator sees topics only on the booking itself, and never the private answers or the patient’s own words", async ({ page, world, context, baseURL }) => {
  const words = `Own words ${world.tag}`;
  const b = await world.booking({ startsAt: at(0, "23:00"), answers: true, words });
  await world.booking({ startsAt: at(1, "19:00"), format: "online", answers: true });
  await world.slot(at(2, "19:00"), "clinic");
  await world.logIn(context, world.coordinator, baseURL!);
  const seen = record(page);
  for (const path of ["/coordinator", "/coordinator/bookings", "/coordinator/availability", "/coordinator/patients", `/coordinator/patients/${b.patientId}`,
    "/coordinator/money", "/coordinator/changes"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect((await Promise.all(seen.bodies)).join("\n")).not.toMatch(/burnout/i);
  await page.goto(`/coordinator/bookings/${b.id}`);
  await expect(page.getByRole("main").getByText(TOPIC)).toBeVisible();
  await expect(page.getByRole("main").getByText("In their own words")).toBeVisible();
  await page.getByRole("button", { name: "Move to another time" }).click();
  await page.getByRole("dialog").getByRole("radio", { name: "7:00 pm" }).check({ force: true });
  await page.getByRole("dialog").getByRole("button", { name: "Move session" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Moved to/ })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const bodies = (await Promise.all(seen.bodies)).join("\n");
  expect(bodies).toContain("Asha Example");
  for (const secret of [SECRET, "Secret Contact", "9800000099", words, "Pune"]) expect(bodies).not.toContain(secret);
  expect(seen.console).toEqual([]);
});

test("staff screens download no picture early that they never show", async ({ page, world, context, browser, baseURL }) => {
  const b = await world.booking({ startsAt: at(0, "23:00") });
  await world.logIn(context, world.coordinator, baseURL!);
  const other = await browser.newContext();
  await world.logIn(other, world.clinician, baseURL!);
  const pages = [
    [page, ["/coordinator", "/coordinator/patients", "/coordinator/money", "/coordinator/settings", "/coordinator/changes", "/coordinator/bookings", "/coordinator/availability", `/coordinator/bookings/${b.id}`]],
    [await other.newPage(), ["/clinician", "/clinician/profile", "/clinician/times", `/clinician/sessions/${b.id}`]],
  ] as const;
  for (const [tab, paths] of pages) {
    for (const path of paths) {
      await tab.goto(`${baseURL}${path}`);
      await tab.waitForLoadState("networkidle");
      const unused = await tab.evaluate(() => {
        const shown = new Set([...document.images].map((image) => image.src));
        return [...document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="image"]')]
          .map((link) => link.href).filter((href) => !shown.has(href));
      });
      expect(unused, path).toEqual([]);
    }
  }
  await other.close();
});

test("a therapist sees the schedule without a recorded view, and one view per opening", async ({ page, world, context, baseURL }) => {
  const b = await world.booking({ startsAt: inMinutes(-10), name: "Asha Example", format: "online", answers: true });
  await world.logIn(context, world.clinician, baseURL!);
  await page.goto("/clinician");
  const row = page.getByRole("listitem").filter({ hasText: "Asha Example" });
  await expect(row).toContainText("Questions answered");
  await row.getByRole("link").hover();
  await page.waitForLoadState("networkidle");
  expect(await world.views(b.id)).toBe(0);
  await row.getByRole("link").click();
  await expect(page.getByText(SECRET)).toBeVisible();
  await expect(page.getByText(TOPIC)).toBeVisible();
  await expect(page.getByText("Pune")).toBeVisible();
  await expect(page.getByRole("link", { name: "+91 98000 00099" })).toHaveAttribute("href", "tel:+919800000099");
  expect(await world.views(b.id)).toBe(1);
  await page.getByRole("button", { name: "Completed" }).click();
  await expect(page.getByText("Saved as Completed.")).toBeVisible();
  expect(await world.views(b.id)).toBe(1);
  await page.goBack();
  await expect(row).toContainText("Completed");
  expect(await world.views(b.id)).toBe(1);
});

// One test per person: together they open almost 60 pages, too many for one time limit when the database is far away.
test.describe("everyone stays in their own area", () => {
  const money = "/coordinator/money/download?sheet=payments&from=2026-01-01&to=2026-01-31";

  const area = async (world: World) => {
    const other = await world.addTherapist("Other");
    const theirs = await world.booking({ startsAt: at(2, "19:00"), therapistId: other.id });
    const mine = await world.booking({ startsAt: at(2, "19:00") });
    return {
      theirs,
      staffPages: ["/coordinator", "/coordinator/patients", `/coordinator/patients/${mine.patientId}`, "/coordinator/money",
        "/coordinator/settings", "/coordinator/changes", "/coordinator/bookings", `/coordinator/bookings/${mine.id}`, "/coordinator/availability",
        "/coordinator/therapists", "/coordinator/therapists/new", `/coordinator/therapists/${other.id}`, `/coordinator/therapists/${other.id}/edit`, "/admin"],
      therapistPages: ["/clinician", "/clinician/times", "/clinician/profile", `/clinician/sessions/${mine.id}`],
    };
  };
  const leadTo = async (page: Page, paths: string[], home: string) => {
    for (const path of paths) {
      await page.goto(path);
      await expect(page, path).toHaveURL(home);
    }
  };

  test("someone who is not logged in", async ({ page, world }) => {
    const { staffPages, therapistPages } = await area(world);
    await leadTo(page, [...staffPages, ...therapistPages, money], "/login");
  });

  test("a patient", async ({ page, world, context, baseURL }) => {
    const { staffPages, therapistPages } = await area(world);
    await world.logIn(context, await world.patient("Pat Example"), baseURL!);
    expect((await context.request.get(money)).status()).toBe(403);
    await leadTo(page, [...staffPages, ...therapistPages], "/account");
  });

  test("a therapist", async ({ page, world, context, baseURL }) => {
    const { staffPages } = await area(world);
    await world.logIn(context, world.clinician, baseURL!);
    expect((await context.request.get(money)).status()).toBe(403);
    await leadTo(page, staffPages, "/clinician");
  });

  test("the admin", async ({ page, world, context, baseURL }) => {
    const { therapistPages } = await area(world);
    await world.logIn(context, world.coordinator, baseURL!);
    await leadTo(page, therapistPages, "/coordinator");
  });

  test("a therapist and somebody else's session", async ({ page, world, context, baseURL }) => {
    const { theirs } = await area(world);
    await world.logIn(context, world.clinician, baseURL!);
    for (const id of [theirs.id, crypto.randomUUID(), "nonsense"]) {
      const response = await page.goto(`/clinician/sessions/${id}`);
      expect(response!.status()).toBe(404);
      expect(response!.headers()["cache-control"]).toContain("no-store");
      await expect(page.getByText("Not found", { exact: true })).toBeVisible();
    }
    expect(await world.views(theirs.id)).toBe(0);
  });
});

test("staff pop-ups show the ring only for the keyboard", async ({ page, world, context, baseURL, browserName }) => {
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto("/coordinator/availability");
  await page.getByRole("button", { name: "Add times" }).click();
  const ringed = () => page.evaluate(() => document.activeElement!.matches(":focus-visible") && getComputedStyle(document.activeElement!).outlineStyle !== "none");
  expect(await ringed()).toBe(false);
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  expect(await ringed()).toBe(true);
});

test("staff screens fit every width and pass the accessibility check", async ({ page, world, context, browser, baseURL }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const today = await world.booking({ startsAt: at(0, "23:00"), name: "Asha Example With A Rather Long Name", format: "online", answers: true });
  await world.booking({ startsAt: at(1, "19:00"), name: "Bina Example" });
  const past = await world.booking({ startsAt: at(-1, "19:00"), name: "Chitra Example" });
  await world.slot(at(2, "19:00"), "online");
  await world.logIn(context, world.coordinator, baseURL!);
  const own = await browser.newContext({ baseURL, reducedMotion: "reduce" });
  await world.logIn(own, world.clinician, baseURL!);
  const clinicianPage = await own.newPage();

  const look = async (tab: typeof page, path: string, name: string) => {
    await tab.goto(path);
    await noSidewaysScroll(tab, [390, 768, 1440]);
    for (const width of [390, 1440]) {
      await tab.setViewportSize({ width, height: 900 });
      await tab.screenshot({ path: `screenshots/staff/${info.project.name}-${width}-${name}.png`, fullPage: true });
    }
    const { violations } = await new AxeBuilder({ page: tab }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0].html}`), path).toEqual([]);
  };
  await look(page, "/coordinator", "today");
  await look(page, "/coordinator/bookings", "bookings");
  await look(page, `/coordinator/bookings/${today.id}`, "booking");
  await look(page, `/coordinator/bookings/${past.id}`, "booking-past");
  await look(page, `/coordinator/availability?week=${indiaDate(at(2, "19:00"))}`, "availability");
  await look(page, "/coordinator/therapists", "therapists");
  await look(page, `/coordinator/therapists/${world.therapist.id}`, "therapist");
  await look(page, `/coordinator/therapists/${world.therapist.id}/edit`, "therapist-edit");
  await look(page, "/coordinator/therapists/new", "therapist-new");
  await noSidewaysScroll(page, [320, 360]); // five links in the bar, on the smallest phones
  for (const place of ["patients", `patients/${today.patientId}`, "money", "settings", "changes", "changes?show=looked"]) await look(page, `/coordinator/${place}`, place.replace(/\W.*/, ""));
  await look(clinicianPage, "/clinician", "schedule");
  await look(clinicianPage, "/clinician/times", "own-times");
  await look(clinicianPage, "/clinician/profile", "own-profile");
  await look(clinicianPage, `/clinician/sessions/${today.id}`, "session");
  await look(clinicianPage, "/clinician?show=past", "past");
  await own.close();

  await page.goto("/coordinator/availability");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("button", { name: "Add times" }).click();
  await page.screenshot({ path: `screenshots/staff/${info.project.name}-390-add-times.png` });
  await noSidewaysScroll(page, [390]);
});

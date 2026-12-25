import AxeBuilder from "@axe-core/playwright";
import { and, eq } from "drizzle-orm";
import type { BrowserContext, Page } from "@playwright/test";
import { booking, patientProfile, payment, therapist, user } from "../../db/schema";
import { at, expect, inMinutes, loginCode, noSidewaysScroll, record, SECRET, test, type World } from "./world";

const NAME = "Ravi Example";
const MOBILE = "9800000002";

const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true }).click();
const step = (page: Page, n: number) => expect(page.getByText(`Step ${n} of 6`)).toBeVisible();

async function toTime(page: Page, world: World) {
  await page.goto("/book");
  await step(page, 1);
  await page.getByRole("checkbox", { name: "Burnout" }).check();
  await next(page);
  await step(page, 2);
  await page.getByRole("radio", { name: new RegExp(world.therapist.name) }).check();
  await next(page);
  await step(page, 3);
}

async function pickTime(page: Page, place: "At the clinic" | "Online", time: string) {
  await page.getByRole("radio", { name: new RegExp(`^${place}`) }).check();
  await page.getByRole("radio", { name: time }).check({ force: true });
  await next(page);
  await step(page, 4);
}

async function fillDetails(page: Page, online: boolean) {
  await step(page, 5);
  await page.getByLabel("Full name").fill(NAME);
  await page.getByLabel("Mobile number").fill(MOBILE);
  await expect(page.getByLabel(/city/i)).toHaveCount(0);
  const boxes = page.getByRole("checkbox");
  await expect(boxes).toHaveCount(online ? 4 : 3);
  for (const box of await boxes.all()) {
    await expect(box).not.toBeChecked();
    await box.check();
  }
  await next(page);
  await step(page, 6);
}

async function agree(page: Page) {
  await page.getByRole("checkbox").check();
  await next(page);
}

/** From the first screen to "Check and pay", already logged in. */
async function toPay(page: Page, world: World, place: "At the clinic" | "Online", time: string) {
  await toTime(page, world);
  await pickTime(page, place, time);
  await agree(page);
  await fillDetails(page, place === "Online");
}

async function newPatient(world: World, context: BrowserContext, baseURL: string) {
  const id = await world.person("patient", `p${Math.random().toString(36).slice(2, 8)}`);
  await world.logIn(context, id, baseURL);
  return id;
}

for (const width of [390, 1440]) {
  test(`a new patient books, pays and answers the questions at ${width}px`, async ({ page, world }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await world.slot(at(3, "19:00"), "clinic");
    await world.slot(at(3, "20:15"), "online");
    const seen = record(page);
    page.on("dialog", (d) => void d.accept());
    const shot = (name: string) => page.screenshot({ path: `screenshots/booking/${info.project.name}-${width}-${name}.png`, fullPage: true, animations: "disabled" });

    await page.goto("/book");
    await shot("1-topic");
    await toTime(page, world);
    await shot("3-time");
    await pickTime(page, "Online", "8:15 pm");
    await shot("4-privacy");
    await agree(page);

    const email = world.email("new");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send code" }).click();
    const code = page.getByLabel("6-digit code");
    await expect(code).toBeFocused();
    const right = await loginCode(email);
    await code.fill(right === "111111" ? "222222" : "111111");
    await expect(page.getByText("That code is not right")).toBeVisible();
    await code.fill(right);
    await step(page, 5);
    await shot("5-details");
    await fillDetails(page, true);
    await expect(page.getByText("until 24 hours before")).toBeVisible();
    await shot("6-pay");
    await page.getByRole("button", { name: "Pay ₹101" }).click();

    await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
    await shot("7-confirmed");
    await expect(page.getByRole("region", { name: "Questions before your session (optional)" })).toBeVisible();
    await page.getByRole("link", { name: "See the questions" }).click();
    await expect(page.getByText("Completely optional.")).toBeVisible();
    await page.getByRole("button", { name: "Send to my therapist" }).click();
    await expect(page.getByText("Nothing is written yet. You can also skip this.")).toBeVisible();
    await page.getByLabel("What brings you here?").fill(SECRET);
    await page.getByLabel("Their name").fill("Secret Contact");
    await page.getByLabel("Their mobile number").fill("9800000099");
    await shot("8-questions");
    await page.getByRole("button", { name: "Send to my therapist" }).click();
    await expect(page.getByText("Thank you")).toBeVisible();
    await page.getByRole("main").getByRole("link", { name: "My profile" }).click();
    await expect(page.getByRole("region", { name: "Coming up" }).getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("link", { name: /^Session questions/ })).toHaveCount(0);
    await shot("9-my-profile");

    // Nothing private may be left behind in addresses, titles, storage, cookies or the console.
    const left = await page.evaluate(() => JSON.stringify([document.title, { ...localStorage }, { ...sessionStorage }, document.cookie, history.state]));
    const outside = decodeURIComponent([left, ...seen.urls, ...seen.console].join("\n"));
    for (const secret of [NAME, "Ravi", MOBILE, "Burnout", "burnout", SECRET, "Secret Contact", email]) {
      expect(outside).not.toContain(secret);
    }
    expect(seen.console.filter((text) => !text.includes("400"))).toEqual([]);
    expect(seen.photosGone.join()).not.toContain(world.therapist.id);
  });
}

test("booking works with only the keyboard", async ({ page, world, context, baseURL, browserName }) => {
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await newPatient(world, context, baseURL!);
  await world.slot(at(3, "19:00"), "clinic");
  await page.goto("/book");
  await expect(page.getByText("Step 1 of 6")).toBeVisible();
  page.on("dialog", (d) => void d.accept());

  async function tabTo(target: ReturnType<Page["locator"]>) {
    for (let i = 0; i < 40; i++) {
      if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
      await page.keyboard.press(tab);
    }
    await expect(target).toBeFocused();
  }
  const go = async (name = "Next") => {
    await tabTo(page.getByRole("button", { name, exact: true }));
    await page.keyboard.press("Enter");
  };

  await tabTo(page.getByRole("checkbox").first());
  await page.keyboard.press("Space");
  await go();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  const mine = page.getByRole("radio", { name: new RegExp(world.therapist.name) });
  await tabTo(page.getByRole("radio").first());
  for (let i = 0; i < 40 && !(await mine.isChecked()); i++) await page.keyboard.press(i === 0 ? "Space" : "ArrowDown");
  await go();
  await tabTo(page.getByRole("radio", { name: /At the clinic/ }));
  await page.keyboard.press("Space");
  await tabTo(page.getByRole("radio", { name: "7:00 pm" }));
  await page.keyboard.press("Space");
  await go();
  await tabTo(page.getByRole("checkbox"));
  await page.keyboard.press("Space");
  await go();
  for (const [label, text] of [["Full name", NAME], ["Mobile number", MOBILE]]) {
    await tabTo(page.getByLabel(label));
    await page.keyboard.type(text);
  }
  for (const box of await page.getByRole("checkbox").all()) {
    await tabTo(box);
    await page.keyboard.press("Space");
  }
  await go();
  await go("Pay ₹111");
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
});

test("two people want the same time: one gets it, the other chooses again", async ({ page, world, context, browser, baseURL }) => {
  await world.slot(at(3, "19:00"), "clinic");
  await world.slot(at(3, "20:15"), "clinic");
  await newPatient(world, context, baseURL!);
  const other = await browser.newContext({ baseURL, extraHTTPHeaders: { "X-Forwarded-For": "10.9.9.9" } });
  await newPatient(world, other, baseURL!);
  const second = await other.newPage();
  await Promise.all([toPay(page, world, "At the clinic", "7:00 pm"), toPay(second, world, "At the clinic", "7:00 pm")]);
  for (const p of [page, second]) p.on("dialog", (d) => void d.accept());

  await page.getByRole("button", { name: "Pay ₹111" }).click();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
  await second.getByRole("button", { name: "Pay ₹111" }).click();
  await step(second, 3);
  await expect(second.getByRole("alert").filter({ hasText: "just taken that time" })).toBeVisible();
  await second.getByRole("radio", { name: /At the clinic/ }).check();
  await expect(second.getByRole("radio", { name: "8:15 pm" })).toBeAttached();
  await expect(second.getByRole("radio", { name: "7:00 pm" })).toHaveCount(0);
  await other.close();
});

test("closing the payment window, trying again and double-clicking make one booking", async ({ page, world, context, baseURL }) => {
  await world.slot(at(3, "19:00"), "clinic");
  const patient = await newPatient(world, context, baseURL!);
  await toPay(page, world, "At the clinic", "7:00 pm");
  page.once("dialog", (d) => void d.dismiss());
  await page.getByRole("button", { name: "Pay ₹111" }).click();
  await expect(page.getByText("The payment window was closed")).toBeVisible();
  await expect(page.getByText("We are keeping this time for you until")).toBeVisible();

  // Going back still shows the time this person holds.
  await page.getByRole("button", { name: "Previous" }).click();
  await page.getByRole("button", { name: "Previous" }).click();
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByRole("radio", { name: "7:00 pm" })).toBeChecked();
  for (const n of [4, 5, 6]) {
    await next(page);
    await step(page, n);
  }
  let asked = 0;
  page.on("dialog", (d) => { asked++; void d.accept(); });
  await page.getByRole("button", { name: "Pay ₹111" }).dblclick();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
  expect(asked).toBe(1);
  expect(await world.db.select().from(booking).where(eq(booking.patientId, patient))).toHaveLength(1);
});

test("a patient changes the time, then cancels with a refund", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient(NAME);
  const b = await world.booking({ startsAt: at(5, "19:00"), patientId: patient });
  await world.slot(at(6, "20:15"), "clinic");
  await world.slot(at(6, "18:00"), "online");
  await world.logIn(context, patient, baseURL!);
  await page.goto(`/account/bookings/${b.id}`);
  await page.getByRole("button", { name: "Change time" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radio", { name: "6:00 pm" })).toHaveCount(0);
  await dialog.getByRole("radio", { name: "8:15 pm" }).check({ force: true });
  await dialog.getByRole("button", { name: "Change time" }).click();
  await expect(page.getByText("Your session is now on")).toBeVisible();
  await expect(page.getByText("8:15 pm to 9:05 pm")).toBeVisible();

  await page.getByRole("button", { name: "Cancel session" }).click();
  await expect(dialog.getByText("You get ₹111 back")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel and refund ₹111" }).click();
  await expect(page.getByText("Your refund of ₹111 has started")).toBeVisible();
  await expect(page.getByText("Refunded, ₹111")).toBeVisible();
  expect((await world.bookingRow(b.id)).status).toBe("cancelled");
});

test("on a phone, the Next button never covers a choice that still has to be made", async ({ page, world }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await world.slot(at(3, "19:00"), "clinic");
  await world.slot(at(3, "20:15"), "online");
  /** Choices in view that a finger would miss, because something lies on top of them. */
  const covered = (which = "form label") => page.locator(which).evaluateAll((labels) => labels.filter((label) => {
    const { x, y, width, height } = label.getBoundingClientRect();
    const middle = y + height / 2;
    return middle > 0 && middle < innerHeight && !label.contains(document.elementFromPoint(x + width / 2, middle));
  }).map((label) => label.textContent));

  await page.goto("/book");
  await expect(page.getByRole("checkbox", { name: "Burnout" })).toBeVisible();
  expect(await covered()).toEqual([]);
  await page.getByRole("checkbox", { name: "Burnout" }).check();
  await next(page);
  await step(page, 2);
  expect(await covered()).toEqual([]);
  await page.getByRole("radio", { name: new RegExp(world.therapist.name) }).check();
  await next(page);
  await page.getByRole("radio", { name: /^Online/ }).check();
  await expect(page.getByRole("radio", { name: "8:15 pm" })).toHaveCount(1);
  expect(await covered()).toEqual([]);

  // Once a time is chosen the button floats, but not on top of that time.
  await page.getByText("8:15 pm", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeInViewport({ ratio: 1 });
  await expect.poll(() => covered("form label:has(input:checked)")).toEqual([]);
});

test("inside the cut-off, a patient is told to call", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient(NAME);
  const b = await world.booking({ startsAt: inMinutes(300), patientId: patient });
  await world.logIn(context, patient, baseURL!);
  await page.goto(`/account/bookings/${b.id}`);
  await expect(page.getByText("Less than 24 hours to go. To change this session, call us on")).toBeVisible();
  await expect(page.getByRole("button", { name: /Cancel|Change time/ })).toHaveCount(0);
});

test("a patient changes between video and audio only, and the link stays", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient(NAME);
  const b = await world.booking({ startsAt: inMinutes(120), format: "online", patientId: patient });
  await world.logIn(context, patient, baseURL!);
  await page.goto(`/account/bookings/${b.id}`);
  const link = (await world.bookingRow(b.id)).meetingUrl;
  await page.getByRole("button", { name: "Change to audio only" }).click();
  await expect(page.getByText("Online, audio only")).toBeVisible();
  expect(await world.bookingRow(b.id)).toMatchObject({ audioOnly: true, meetingUrl: link });
  await page.getByRole("button", { name: "Change to video" }).click();
  await expect(page.getByText("Online, video")).toBeVisible();
  expect((await world.bookingRow(b.id)).audioOnly).toBe(false);
});

test("a patient joins an online session", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient(NAME);
  const b = await world.booking({ startsAt: inMinutes(120), format: "online", patientId: patient });
  await world.logIn(context, patient, baseURL!);
  await page.goto(`/account/bookings/${b.id}`);
  await expect(page.getByText("You can join here from")).toBeVisible();
  await world.moveSlot(b.slotId, inMinutes(5));
  await page.reload();
  await page.getByRole("button", { name: "Join session" }).click();
  await expect(page.getByText("Enter your city.")).toBeVisible();
  await page.getByLabel("Which city are you in today?").fill("Mumbai");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Join session" }).click();
  await expect(page.getByText("link is not ready yet")).toBeVisible();

  const link = `${baseURL}/fees?meeting=${world.tag}`;
  await world.db.update(booking).set({ meetingUrl: link }).where(eq(booking.id, b.id));
  await page.getByRole("button", { name: "Join session" }).click();
  await page.waitForURL(link);
  expect((await world.bookingRow(b.id)).patientCity).toBe("Mumbai");
});

test("an online session on a phone, from booking to the end", async ({ page, world, context, browser, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await world.slot(at(3, "20:15"), "online");
  await world.slot(at(4, "18:00"), "online");
  await world.slot(at(4, "19:30"), "clinic");
  const patient = await newPatient(world, context, baseURL!);
  page.on("dialog", (d) => void d.accept());

  // The patient asks for audio only, books and pays.
  await toTime(page, world);
  await page.getByRole("radio", { name: /^Online/ }).check();
  await expect(page.getByRole("radio", { name: /^Video/ })).toBeChecked();
  await page.getByRole("radio", { name: /^Audio only/ }).check();
  await pickTime(page, "Online", "8:15 pm");
  await agree(page);
  await fillDetails(page, true);
  await expect(page.getByText("Online, audio only")).toBeVisible();
  await page.getByRole("button", { name: "Pay ₹101" }).click();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
  await expect(page.getByText("Online, audio only")).toBeVisible();
  const [b] = await world.db.select().from(booking).where(eq(booking.patientId, patient));
  expect(b.audioOnly).toBe(true);

  // The coordinator adds the private link from the to-do list.
  const staff = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  await world.logIn(staff, world.coordinator, baseURL!);
  const desk = await staff.newPage();
  const link = (name: string) => `${baseURL}/fees?meeting=${world.tag}-${name}`.replace("http://", "https://");
  const addLink = async (name: string) => {
    await desk.goto(`/coordinator/bookings/${b.id}`);
    await desk.getByRole("textbox", { name: "Link" }).fill(link(name));
    await desk.getByRole("button", { name: "Save link" }).click();
    await expect(desk.getByRole("button", { name: "Change link" })).toBeVisible();
  };
  await desk.goto("/coordinator");
  await desk.getByRole("button", { name: /things? to do$/ }).click();
  await expect(desk.getByRole("region", { name: "To do" }).getByRole("listitem").filter({ hasText: NAME })).toContainText("Add the session link");
  await addLink("first");
  await expect(desk.getByText("Online, audio only")).toBeVisible();

  // The patient moves it. Only online times are offered, and the old link is gone.
  await page.goto(`/account/bookings/${b.id}`);
  await page.getByRole("button", { name: "Change time" }).click();
  const dialog = page.getByRole("dialog");
  // On a phone the pop-up first slides up from the bottom.
  await dialog.evaluate((sheet) => Promise.all(sheet.getAnimations().map((a) => a.finished)));
  await dialog.getByRole("radio", { name: /^\w+, \d+ \w+$/ }).last().check({ force: true });
  await expect(dialog.getByRole("radio", { name: "7:30 pm" })).toHaveCount(0);
  await dialog.getByRole("radio", { name: "6:00 pm" }).check({ force: true });
  await dialog.getByRole("button", { name: "Change time" }).click();
  await expect(page.getByText("Your session is now on")).toBeVisible();
  expect((await world.bookingRow(b.id)).meetingUrl).toBeNull();
  await addLink("second");

  // The session is about to start: the patient and the therapist open the same link.
  await world.moveSlot((await world.bookingRow(b.id)).slotId, inMinutes(5));
  await page.goto("/account");
  await page.getByRole("link", { name: "Join session" }).click();
  await page.getByLabel("Which city are you in today?").fill("Pune");
  await page.getByRole("checkbox").check();
  const opened = page.waitForRequest((r) => r.url() === link("second"));
  await page.getByRole("button", { name: "Join session" }).click();
  await opened;
  const room = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  await world.logIn(room, world.clinician, baseURL!);
  const doctor = await room.newPage();
  await doctor.goto(`/clinician/sessions/${b.id}`);
  await expect(doctor.getByRole("link", { name: "Open session link" })).toHaveAttribute("href", link("second"));
  await expect(doctor.getByText("The patient chose audio only, so cameras stay off.")).toBeVisible();

  // It is over: the therapist records it, and nobody can join any more.
  await world.moveSlot((await world.bookingRow(b.id)).slotId, inMinutes(-55));
  await doctor.reload();
  await doctor.getByRole("button", { name: "Completed" }).click();
  await expect(doctor.getByText("Saved as Completed.")).toBeVisible();
  await page.goto(`/account/bookings/${b.id}`);
  await expect(page.getByRole("main").getByText("Completed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Join session" })).toHaveCount(0);
  await staff.close();
  await room.close();
});

test("a patient who closed the booking page can still pay for the time they hold", async ({ page, world, context, baseURL }) => {
  await world.slot(at(3, "19:00"), "clinic");
  const patient = await newPatient(world, context, baseURL!);
  await toPay(page, world, "At the clinic", "7:00 pm");
  page.once("dialog", (d) => void d.dismiss());
  await page.getByRole("button", { name: "Pay ₹111" }).click();
  await expect(page.getByText("The payment window was closed")).toBeVisible();

  await page.goto("/account");
  await expect(page.getByText("Waiting for payment")).toBeVisible();
  await page.getByRole("link", { name: /^Finish paying by/ }).click();
  await expect(page.getByText("We are keeping this time until")).toBeVisible();
  page.once("dialog", (d) => void d.dismiss());
  await page.getByRole("button", { name: "Pay ₹111" }).click();
  await expect(page.getByText("The payment window was closed")).toBeVisible();
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Pay ₹111" }).click();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
  expect(await world.db.select().from(booking).where(eq(booking.patientId, patient))).toMatchObject([{ status: "confirmed" }]);
});

test("the profile shows the session now, the next ones and the past ones, and saves new details", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient("Asha Example");
  const now = await world.booking({ startsAt: inMinutes(-10), patientId: patient, format: "online" });
  await world.booking({ startsAt: at(3, "18:00"), patientId: patient });
  await world.booking({ startsAt: at(-3, "18:00"), patientId: patient, status: "completed" });
  await world.booking({ startsAt: at(4, "18:00"), patientId: patient, status: "cancelled" });
  await world.logIn(context, patient, baseURL!);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account");
  await expect(page.getByRole("region", { name: "Coming up" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Session questions/ })).toHaveAttribute("href", `/account/bookings/${now.id}/intake`);
  await page.getByRole("link", { name: /^Past sessions/ }).click();
  await expect(page).toHaveURL("/account/past");
  const past = page.getByRole("main").getByRole("listitem");
  await expect(past).toHaveCount(2);
  await expect(past.filter({ hasText: "Cancelled" })).toHaveCount(1);
  await page.getByRole("main").getByRole("link", { name: "My profile" }).click();

  await page.getByRole("link", { name: "My details" }).click();
  await expect(page).toHaveURL("/account/details");
  await page.getByRole("button", { name: "Edit my details" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Mobile number").fill("123");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Enter a 10-digit Indian mobile number.")).toBeVisible();
  await dialog.getByLabel("Full name").fill("Asha New");
  await dialog.getByLabel("Mobile number").fill("98765 43210");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("main").getByText("Asha New")).toBeVisible();
  await expect(page.getByText("+91 98765 43210")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "My profile" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hello, Asha");

  await page.getByRole("region", { name: "Your session now" }).getByRole("link", { name: "Join session" }).click();
  await expect(page).toHaveURL(`/account/bookings/${now.id}`);
  // The public pages lead back here, and say "Log in" again after logging out.
  await page.goto("/fees");
  await page.getByRole("button", { name: "My account" }).click();
  const menu = page.locator("#account-menu");
  await expect(menu.getByText("Asha New")).toBeVisible();
  await expect(menu.getByRole("link")).toHaveText(["My profile"]);
  await menu.getByRole("link", { name: "My profile" }).click();
  await expect(page).toHaveURL("/account");
  await page.getByRole("button", { name: "My account" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/fees");
  await expect(page.getByRole("button", { name: "My account" })).toBeHidden();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
});

test("a past session has a receipt and leads to booking the same therapist again, and a coming one goes in the calendar", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient("Asha Example");
  const past = await world.booking({ startsAt: at(-3, "18:00"), patientId: patient, status: "completed" });
  const next = await world.booking({ startsAt: at(1, "18:00"), patientId: patient });
  const theirs = await world.booking({ startsAt: at(2, "18:00") });
  await world.logIn(context, patient, baseURL!);
  await page.goto("/account");
  const soon = page.getByRole("region", { name: "Coming up" });
  await expect(soon.getByRole("heading", { name: "Tomorrow, 6:00 pm" })).toBeVisible();
  await soon.getByRole("link", { name: /Tomorrow, 6:00 pm/ }).click();
  await expect(page).toHaveURL(`/account/bookings/${next.id}`);
  await expect(page.getByText("6:00 pm to 6:50 pm")).toBeVisible();

  const entry = await page.request.get(`/account/bookings/${next.id}/calendar`);
  expect(entry.headers()).toMatchObject({ "content-type": "text/calendar; charset=utf-8", "cache-control": "private, no-store" });
  expect(await entry.text()).toContain("SUMMARY:Appointment");
  for (const id of [theirs.id, past.id]) expect((await page.request.get(`/account/bookings/${id}/calendar`)).status()).toBe(404);
  expect((await page.goto(`/account/bookings/${theirs.id}/receipt`))!.status()).toBe(404);

  await page.goto(`/account/bookings/${past.id}`);
  await page.getByRole("link", { name: "See the receipt" }).click();
  await expect(page.getByRole("heading", { name: "Payment receipt" })).toBeVisible();
  await expect(page.getByText("Test payment. No real money was taken.")).toBeVisible();
  await expect(page.getByText("₹111")).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();

  await page.getByRole("link", { name: `Book with ${world.therapist.name} again` }).click();
  await expect(page.getByText(`With ${world.therapist.name}`)).toBeVisible();
  await page.getByRole("checkbox", { name: "Burnout" }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Step 3 of 6")).toBeVisible();
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByRole("radio", { name: new RegExp(world.therapist.name) })).toBeChecked();
});

test("login sends each person to the right place and ignores outside addresses", async ({ page, world, context }) => {
  const visit = async (address: string, name: string) => {
    await page.goto(address);
    await page.getByLabel("Email").fill(world.email(name));
    await page.getByRole("button", { name: "Send code" }).click();
    await expect(page.getByRole("button", { name: /Send a new code in/ })).toBeDisabled();
    await page.getByLabel("6-digit code").fill(await loginCode(world.email(name)));
  };
  await page.goto("/account");
  await expect(page).toHaveURL("/login");
  await visit("/login?next=//evil.example/account", "someone");
  await expect(page.getByRole("heading", { name: "My profile" })).toBeVisible();
  await expect(page).toHaveURL("/account");
  await expect(page.getByText("Nothing booked yet")).toBeVisible();
  await page.getByRole("button", { name: "My account" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/account");
  await expect(page).toHaveURL("/login");

  await visit("/login", "coordinator");
  await expect(page).toHaveURL("/coordinator");
  await page.goto("/book"); // the admin can also book, as a patient
  await step(page, 1);
  await context.clearCookies();
  await visit("/login", "clinician");
  await expect(page).toHaveURL("/clinician");
  await page.goto("/book");
  await expect(page.getByRole("heading", { name: "Booking needs a patient login" })).toBeVisible();
});

test("the public pages ask the server who is logged in, whatever the browser remembers", async ({ page, world, context, baseURL }) => {
  const account = page.getByRole("button", { name: "My account" });
  const logIn = page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Log in" });
  await page.goto("/");
  await expect(logIn).toBeVisible();
  await expect(account).toBeHidden();
  expect(await (await page.request.get("/api/me")).json()).toEqual({ account: null });

  // Logged in, though this browser has no note of it.
  await world.logIn(context, world.coordinator, baseURL!);
  for (const path of ["/", "/services", "/team", "/fees", "/nowhere"]) {
    await page.goto(path);
    await expect(account, path).toBeVisible();
    await expect(logIn, path).toBeHidden();
  }
  await account.click();
  const menu = page.locator("#account-menu");
  await expect(menu.getByText(world.email("coordinator"))).toBeVisible();
  await expect(menu.getByRole("link")).toHaveText(["My profile", "Admin"]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(account).toBeFocused();
  await account.click();
  await page.locator("h1").click();
  await expect(menu).toBeHidden();
  const answer = await page.request.get("/api/me");
  expect(answer.headers()["cache-control"]).toBe("private, no-store");

  // The login has ended, though this browser still remembers it.
  await context.clearCookies();
  await page.goto("/fees");
  await expect(logIn).toBeVisible();
  await expect(account).toBeHidden();
});

test("the profile icon fits beside the other buttons at every width", async ({ page, world, context, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await world.logIn(context, world.coordinator, baseURL!);
  for (const path of ["/", "/fees", "/account", "/coordinator", "/book"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "My account" })).toBeVisible();
    await noSidewaysScroll(page, [320, 360, 390, 768, 900, 1024, 1440]);
    for (const width of [320, 360, 390, 768, 900, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const overlaps = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll("header :is(a, button)")].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect());
        return boxes.some((a, i) => boxes.slice(i + 1).some((b) =>
          a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
      });
      expect(overlaps, `${path} at ${width}px`).toBe(false);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "My account" }).click();
    const { violations } = await new AxeBuilder({ page }).include("header").analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), path).toEqual([]);
  }
});

test("one patient cannot open another patient's booking", async ({ page, world, context, baseURL }) => {
  const b = await world.booking({ startsAt: at(5, "19:00"), name: "Asha Example" });
  await newPatient(world, context, baseURL!);
  for (const path of [`/account/bookings/${b.id}`, `/account/bookings/${b.id}/intake`, `/book/confirmed/${b.id}`, "/account/bookings/not-a-booking", `/account/bookings/${b.id}/receipt`]) {
    const response = await page.goto(path);
    expect(response!.status(), path).toBe(404);
    await expect(page.getByText("Not found", { exact: true })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(b.reference);
  }
});

test("a booking goes on where it was after the page is loaded again, and starts anew otherwise", async ({ page, world, context, baseURL }) => {
  await world.slot(at(3, "19:00"), "clinic");
  await newPatient(world, context, baseURL!);
  await toPay(page, world, "At the clinic", "7:00 pm");
  await page.reload();
  await step(page, 6);
  await expect(page.getByRole("main").getByText("Burnout")).toBeVisible();
  await expect(page).toHaveURL(/\/book$/);
  // Back still goes one step at a time, with the answers.
  await page.goBack();
  await step(page, 5);
  await expect(page.getByLabel("Full name")).toHaveValue(NAME);
  await page.reload();
  await step(page, 5);
  await page.goBack();
  await page.goBack();
  await step(page, 3);
  await expect(page.getByRole("radio", { name: "7:00 pm" })).toBeChecked();
  // Someone who opens the page anew starts anew, and logging out leaves nothing behind.
  await page.goto("/fees");
  await page.goto("/book");
  await step(page, 1);
  await expect(page.getByRole("checkbox", { name: "Burnout" })).not.toBeChecked();
  await toPay(page, world, "At the clinic", "7:00 pm");
  const kept = () => page.evaluate(() => sessionStorage.getItem("pause-booking-2"));
  expect(await kept()).toContain("burnout");
  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Pay ₹111" }).click();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
  expect(await kept()).toBeNull();
});

test("a fee that changes in the meantime is shown first, and only the shown fee is charged", async ({ page, world, context, baseURL }) => {
  await world.slot(at(3, "19:00"), "clinic");
  const patient = await newPatient(world, context, baseURL!);
  await toPay(page, world, "At the clinic", "7:00 pm");
  await world.db.update(therapist).set({ feeClinicPaise: 15_000 }).where(eq(therapist.id, world.therapist.id));
  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Pay ₹111" }).click();
  await expect(page.getByText("The fee for this session is now ₹150. You have not paid yet.")).toBeVisible();
  await page.getByRole("button", { name: "Pay ₹150" }).click();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
  expect(await world.db.select({ paid: payment.amountPaise }).from(payment).innerJoin(booking, eq(booking.id, payment.bookingId)).where(eq(booking.patientId, patient)))
    .toEqual([{ paid: 15_000 }]);
});

test("a session within a day says before payment that it can’t be changed online", async ({ page, world, context, baseURL }) => {
  const soon = inMinutes(20 * 60);
  await world.slot(soon, "clinic");
  await newPatient(world, context, baseURL!);
  await toTime(page, world);
  await page.getByRole("radio", { name: /^At the clinic/ }).check();
  await page.locator('input[type="radio"][name*="time"], main form input[type="radio"]').last().check({ force: true });
  await next(page);
  await agree(page);
  await fillDetails(page, false);
  await expect(page.getByText("so you can’t change or cancel it online after you pay")).toBeVisible();
  await expect(page.getByText("Free to change")).toHaveCount(0);
});

test("leaving the questions with unsent answers asks first", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient(NAME);
  const b = await world.booking({ startsAt: at(5, "19:00"), patientId: patient, answers: true });
  await world.logIn(context, patient, baseURL!);
  await page.goto(`/account/bookings/${b.id}/intake`);
  await expect(page.getByText("You have already sent your answers")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(SECRET);
  await page.getByLabel("What brings you here?").fill("Something new");
  page.once("dialog", (d) => { expect(d.message()).toContain("not sent yet"); void d.dismiss(); });
  await page.getByRole("link", { name: "Back to this session" }).click();
  await expect(page.getByLabel("What brings you here?")).toHaveValue("Something new");
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("link", { name: "Back to this session" }).click();
  await expect(page).toHaveURL(`/account/bookings/${b.id}`);
});

test("pop-ups show a focus ring only for the keyboard, and reduced motion stops movement", async ({ page, world, context, baseURL, browserName }) => {
  const patient = await world.patient(NAME);
  const b = await world.booking({ startsAt: at(5, "19:00"), patientId: patient });
  await world.logIn(context, patient, baseURL!);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/account/bookings/${b.id}`);
  await page.getByRole("button", { name: "Cancel session" }).click();
  const ring = () => page.evaluate(() => {
    const style = getComputedStyle(document.activeElement!);
    return { tag: document.activeElement!.tagName, ring: style.outlineStyle !== "none" && style.outlineWidth !== "0px" };
  });
  expect(await ring()).toEqual({ tag: "H2", ring: false });
  expect(await page.getByRole("dialog").evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  expect(await ring()).toEqual({ tag: "BUTTON", ring: true });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("the public pop-up and menu lead to booking and login", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-book]").first().click();
  const modal = page.locator("#modal");
  await expect(modal.getByRole("link", { name: "Message on WhatsApp" })).toBeVisible();
  await modal.getByRole("link", { name: "Book on this website" }).click();
  await expect(page).toHaveURL("/book");
  await page.goto("/fees");
  await expect(page.getByText("At our clinic in Dwarka or online").first()).toBeVisible();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Log in" }).click();
  await expect(page).toHaveURL("/login");
});

test("patient screens fit every width and pass the accessibility check", async ({ page, world, context, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login");
  await noSidewaysScroll(page, [320, 390, 768, 1440]);
  const patient = await world.patient(NAME);
  const b = await world.booking({ startsAt: at(5, "19:00"), patientId: patient });
  const online = await world.booking({ startsAt: inMinutes(5), format: "online", patientId: patient });
  await world.booking({ startsAt: at(-3, "19:00"), patientId: patient, status: "completed" });
  await world.slot(at(4, "19:00"), "clinic");
  await world.logIn(context, patient, baseURL!);
  const check = async () => {
    await noSidewaysScroll(page, [320, 390, 768, 1440]);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0].html}`), page.url()).toEqual([]);
  };
  for (const path of ["/account", `/account/bookings/${b.id}`, `/account/bookings/${online.id}`, `/account/bookings/${b.id}/receipt`, `/account/bookings/${b.id}/intake`, `/book/confirmed/${b.id}`]) {
    await page.goto(path);
    await check();
  }
  await page.goto("/book");
  await check();
  await page.getByRole("checkbox", { name: "Burnout" }).check();
  await next(page);
  await check();
  await page.getByRole("radio", { name: new RegExp(world.therapist.name) }).check();
  await next(page);
  await page.getByRole("radio", { name: /At the clinic/ }).check();
  await page.getByRole("radio", { name: "7:00 pm" }).check({ force: true });
  await check();
  await next(page);
  await check();
  await agree(page);
  await step(page, 5);
  await expect(page.getByLabel("Full name")).toHaveValue(NAME);
  await next(page);
  await expect(page.getByRole("checkbox", { name: "I am 18 or older." })).toBeFocused();
  await check();
});

test("the states page is not on the real site", async ({ page }) => {
  expect((await page.goto("/dev/states"))!.status()).toBe(404);
});

test("the server keeps a patient's login a patient's login", async ({ request, world }) => {
  const email = world.email("sneaky");
  await request.post("/api/auth/email-otp/send-verification-otp", { data: { email, type: "sign-in" } });
  await request.post("/api/auth/sign-in/email-otp", { data: { email, otp: await loginCode(email), role: "coordinator" } });
  const rows = await world.db.select().from(user).leftJoin(patientProfile, eq(patientProfile.userId, user.id))
    .where(and(eq(user.email, email), eq(user.role, "coordinator")));
  expect(rows).toHaveLength(0);
});

import { eq } from "drizzle-orm";
import { bookingTopic, bookingWords, therapist, therapistTopic, topic } from "../../db/schema";
import { indiaToday } from "../../lib/dates";
import { at, expect, noSidewaysScroll, record, SECRET, test } from "./world";

const HIDDEN = /11[24] ?|14416|Tele MANAS/;

test("a patient picks three topics and adds their own words, and only their therapist reads the words", async ({ page, world, context, browser, baseURL }) => {
  const words = `My own words ${world.tag}, which are a little longer than one line of a phone would ever hold, so they are cut in the summary.`;
  await world.slot(at(3, "19:00"), "clinic");
  // One therapist helps with everything chosen here, the other with nothing but the last one.
  const narrow = await world.addTherapist("Narrow");
  const [burnout] = await world.db.select().from(topic).where(eq(topic.slug, "burnout"));
  await world.db.delete(therapistTopic).where(eq(therapistTopic.therapistId, narrow.id));
  await world.db.insert(therapistTopic).values({ therapistId: narrow.id, topicId: burnout.id });

  const patient = await world.patient("Asha Example");
  await world.logIn(context, patient, baseURL!);
  await page.setViewportSize({ width: 390, height: 844 });
  const seen = record(page);
  page.on("dialog", (d) => void d.accept());
  await page.goto("/book");
  const next = () => page.getByRole("button", { name: "Next", exact: true }).click();
  await next();
  await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible(); // says what is missing
  await page.getByRole("checkbox", { name: "Burnout" }).check();
  const NOT_SURE = "Something else, or not sure";
  const others = (await world.db.select({ slug: topic.slug, label: topic.label }).from(topic).where(eq(topic.hidden, false)).orderBy(topic.displayOrder))
    .filter((t) => t.slug !== "burnout" && t.label !== NOT_SURE);
  const tick = (label: string) => page.getByRole("checkbox", { name: label, exact: true });
  await tick(others[0].label).check();
  await tick(NOT_SURE).check();
  await expect(tick(others[1].label)).toBeDisabled(); // three is the most
  await page.getByRole("textbox").fill(words);
  await next();

  const cards = page.getByRole("radio");
  const names = await page.locator("main label").allInnerTexts();
  const place = (name: string) => names.findIndex((text) => text.includes(name));
  await expect(cards.first()).toBeAttached();
  expect(place(world.therapist.name)).toBeLessThan(place(narrow.name)); // the better match stands first
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(tick(others[0].label)).toBeChecked();
  await expect(page.getByRole("textbox")).toHaveValue(words);
  await next();
  await page.getByRole("radio", { name: new RegExp(world.therapist.name) }).check();
  await next();
  await page.getByRole("radio", { name: /At the clinic/ }).check();
  await page.getByText("7:00 pm", { exact: true }).click();
  // Going back before pressing Next keeps the place and the time too.
  const previous = () => page.getByRole("button", { name: "Previous" }).click();
  await previous();
  await expect(page.getByRole("radio", { name: new RegExp(world.therapist.name) })).toBeChecked();
  await next();
  await expect(page.getByRole("radio", { name: "7:00 pm" })).toBeChecked();
  await next();
  await page.getByRole("checkbox").check();
  await next();
  await page.getByLabel("Full name").fill("Asha Exam");
  await previous();
  await next();
  await expect(page.getByLabel("Full name")).toHaveValue("Asha Exam");
  await page.getByLabel("Full name").fill("Asha Example");
  await page.getByLabel("Mobile number").fill("9800000001");
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await next();
  await expect(page.getByText("In your own words")).toBeVisible();
  await noSidewaysScroll(page, [320, 390, 768, 1280]);
  await page.getByRole("button", { name: "Pay ₹111" }).click();
  await expect(page.getByRole("heading", { name: "Your session is confirmed" })).toBeVisible();
  const id = page.url().split("/").pop()!;
  expect(seen.urls.join(" ")).not.toMatch(/own%20words|own\+words|burnout/i);

  const rows = await world.db.select({ slug: topic.slug }).from(bookingTopic).innerJoin(topic, eq(topic.id, bookingTopic.topicId)).where(eq(bookingTopic.bookingId, id));
  expect(rows.map((r) => r.slug).sort()).toEqual(["burnout", others[0].slug, "not-sure"].sort());
  expect((await world.db.select().from(bookingWords).where(eq(bookingWords.bookingId, id)))[0].words).toBe(words);

  const staff = async (userId: string, path: string) => {
    const own = await browser.newContext({ baseURL });
    await world.logIn(own, userId, baseURL!);
    const tab = await own.newPage();
    const got = record(tab);
    await tab.goto(path);
    await tab.waitForLoadState("networkidle");
    const text = await tab.getByRole("main").innerText();
    const sent = (await Promise.all(got.bodies)).join("\n");
    await own.close();
    return { text, sent };
  };
  const own = await staff(world.clinician, `/clinician/sessions/${id}`);
  expect(own.text).toContain(words);
  expect(own.text).toContain("Burnout");
  const admin = await staff(world.coordinator, `/coordinator/bookings/${id}`);
  expect(admin.text).toContain("Burnout");
  expect(admin.text).toContain("In their own words");
  expect(admin.sent).not.toContain(world.tag + ", which");
});

test("the admin finds a patient, corrects the number and writes down a payment at the clinic", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient(`Dina ${world.tag}`);
  const past = await world.booking({ startsAt: at(-1, "19:00"), patientId: patient, status: "completed", unpaid: true });
  await world.booking({ startsAt: at(-2, "19:00"), patientId: patient, status: "completed" });
  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto("/coordinator/patients");
  await page.getByRole("searchbox").fill(world.tag);
  await expect(page.getByRole("status").filter({ hasText: "1 patient" })).toBeVisible();
  expect(page.url()).not.toContain(world.tag);
  await page.getByRole("link", { name: `Dina ${world.tag}` }).click();
  await expect(page).toHaveURL(`/coordinator/patients/${patient}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Dina ${world.tag}`);
  await expect(page.getByRole("main")).toContainText("₹111");

  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Change details" }).click();
  await dialog.getByLabel("Mobile number").fill("12");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByLabel("Mobile number")).toHaveAttribute("aria-invalid", "true");
  await dialog.getByLabel("Mobile number").fill("98765 11111");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "+91 98765 11111" })).toBeVisible();

  await page.goto(`/coordinator/bookings/${past.id}`);
  await page.getByRole("button", { name: "Write down a payment" }).click();
  await dialog.getByLabel("Amount ₹").fill("1,500");
  await dialog.getByLabel("Paid by").selectOption({ label: "UPI" });
  await dialog.getByRole("button", { name: "Save payment" }).click();
  await expect(page.getByText(/₹1,500 by UPI/)).toBeVisible();

  const today = indiaToday();
  await page.goto(`/coordinator/money?from=${today}&to=${today}`);
  await expect(page.getByRole("region", { name: "Every payment" }).getByRole("listitem").filter({ hasText: `Dina ${world.tag}` }).filter({ hasText: "₹1,500" })).toContainText("UPI");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download for Excel, every payment" }).click()]);
  expect(file.suggestedFilename()).toBe(`the-pause-payments-${today}-to-${today}.csv`);
  const csv = await (await page.request.get(`/coordinator/money/download?from=${today}&to=${today}&sheet=payments`)).text();
  expect(csv).toContain(`Dina ${world.tag}`);
  expect(csv).not.toMatch(/burnout|Pune|@example\.com/i);
  expect((await page.request.get(`/coordinator/money/download?from=nonsense&to=${today}`)).status()).toBe(400);

  await page.goto(`/coordinator/bookings/${past.id}`);
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await dialog.getByRole("button", { name: "Remove payment" }).click();
  await expect(page.getByRole("button", { name: "Write down a payment" })).toBeVisible();

  // Everything above is remembered, with who did it.
  await page.goto("/coordinator/changes");
  for (const text of ["Payment at the clinic written down", "Payment at the clinic removed", "Patient’s details changed", "Money report downloaded"]) {
    await expect(page.getByText(text).first()).toBeVisible();
  }
});

test("the admin books from the bookings page for someone who called", async ({ page, world, context, baseURL }) => {
  await world.slot(at(4, "18:00"), "clinic");
  await world.logIn(context, world.coordinator, baseURL!);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/coordinator/bookings");
  await page.getByRole("button", { name: "New booking" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Therapist").selectOption({ label: world.therapist.name });
  await dialog.getByText("6:00 pm", { exact: true }).click(); // a real tap, once the sheet stands still
  await dialog.getByRole("button", { name: "Next: the patient" }).click();
  await dialog.getByLabel("Patient’s name").fill("Cara Caller");
  await dialog.getByLabel("Mobile number").fill("98765 43210");
  await dialog.getByLabel("Email").fill(world.email("caller"));
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Book", exact: true }).click();
  await expect(page.getByText("Booked for Cara Caller.")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Cara Caller" }).first()).toBeVisible();
});

test("a therapist changes their profile, and patients see it only after the admin approves", async ({ page, world, context, browser, baseURL }) => {
  const own = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  await world.logIn(own, world.clinician, baseURL!);
  const tab = await own.newPage();
  await tab.goto("/clinician/profile");
  await expect(tab.getByText("₹111").first()).toBeVisible();
  await tab.getByRole("button", { name: "Change my profile" }).click();
  await expect(tab.getByLabel(/₹|Minutes/)).toHaveCount(0); // the clinic sets those
  await tab.getByLabel("About").fill("");
  await tab.getByRole("button", { name: "Send to the clinic" }).click();
  await expect(tab.getByLabel("About")).toBeFocused();
  await tab.getByLabel("About").fill(`New words ${world.tag}`);
  await tab.getByRole("button", { name: "Send to the clinic" }).click();
  await expect(tab.getByRole("region", { name: "Waiting for the clinic" })).toContainText(`New words ${world.tag}`);
  const bio = async () => (await world.db.select({ bio: therapist.bio }).from(therapist).where(eq(therapist.id, world.therapist.id)))[0].bio;
  expect(await bio()).toBe("Only for testing.");

  await world.logIn(context, world.coordinator, baseURL!);
  await page.goto("/coordinator");
  await page.getByRole("region", { name: "To do" }).getByRole("listitem").filter({ hasText: world.therapist.name }).filter({ hasText: /profile/i }).getByRole("link").click();
  const review = page.getByRole("region", { name: "Changes to approve" });
  await expect(review).toContainText("Only for testing.");
  await review.getByRole("button", { name: "Send back with a note" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("A little shorter, please.");
  await page.getByRole("dialog").getByRole("button", { name: "Send back", exact: true }).click();
  await expect(review).toHaveCount(0);

  await tab.reload();
  const asked = tab.getByRole("region", { name: "The clinic asked for a change" });
  await expect(asked).toContainText("A little shorter, please.");
  await asked.getByRole("button", { name: "Change it" }).click();
  await tab.getByLabel("About").fill(`Short ${world.tag}`);
  await tab.getByRole("button", { name: "Send to the clinic" }).click();
  await expect(tab.getByRole("region", { name: "Waiting for the clinic" })).toContainText(`Short ${world.tag}`);

  await page.reload();
  await review.getByRole("button", { name: "Approve" }).click();
  await expect(review).toHaveCount(0);
  expect(await bio()).toBe(`Short ${world.tag}`);
  await expect.poll(async () => (await page.request.get("/team")).text()).toContain(`Short ${world.tag}`);
  await own.close();
});

test("staff pages have no emergency footer, patients keep it", async ({ page, world, context, browser, baseURL }) => {
  await world.logIn(context, world.coordinator, baseURL!);
  for (const path of ["/coordinator", "/coordinator/settings"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("footer")).toHaveCount(0);
  }
  const own = await browser.newContext({ baseURL });
  await world.logIn(own, await world.patient("Asha Example"), baseURL!);
  const tab = await own.newPage();
  for (const path of ["/account", "/book", "/", "/login"]) {
    await tab.goto(path);
    await expect(tab.locator("footer"), path).toContainText(HIDDEN);
  }
  await own.close();
});

test("the patient's profile opens with the next session, and the calendar holds nothing private", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient("Asha Example");
  const b = await world.booking({ startsAt: at(2, "19:00"), patientId: patient, answers: true, words: SECRET });
  await world.booking({ startsAt: at(5, "19:00"), patientId: patient });
  await world.logIn(context, patient, baseURL!);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hello, Asha");
  await expect(page.getByRole("region", { name: "Coming up" }).getByRole("listitem")).toHaveCount(2);
  await page.goto(`/account/bookings/${b.id}`);
  const google = new URL((await page.getByRole("link", { name: /Google Calendar/ }).getAttribute("href"))!);
  expect(google.origin).toBe("https://calendar.google.com");
  const file = await (await page.request.get(`/account/bookings/${b.id}/calendar`)).text();
  expect(file).toContain("BEGIN:VEVENT");
  for (const text of [decodeURIComponent(google.href), file]) expect(text).not.toMatch(/burnout|therap|Secret/i);
});

test("a patient changes and cancels a session from the note on their profile", async ({ page, world, context, baseURL }) => {
  const patient = await world.patient("Asha Example");
  const b = await world.booking({ startsAt: at(3, "19:00"), patientId: patient, answers: true });
  await world.slot(at(4, "18:00"));
  await world.logIn(context, patient, baseURL!);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account");
  const note = page.getByRole("region", { name: "Coming up" });
  const dialog = page.getByRole("dialog");
  await expect(note.getByRole("link", { name: "Directions" })).toHaveAttribute("href", /^https:/);
  await note.getByRole("button", { name: "Calendar" }).click();
  await expect(dialog.getByRole("link", { name: /Google Calendar/ })).toHaveAttribute("href", /^https:\/\/calendar\.google\.com/);
  await dialog.getByRole("button", { name: "Close" }).click();

  await note.getByRole("button", { name: "Change" }).click();
  await expect(dialog).toContainText("Free to change or cancel until");
  await dialog.getByRole("button", { name: "Change time" }).click();
  await dialog.getByRole("radio", { name: /^\w+, \d+ \w+$/ }).last().check({ force: true });
  await dialog.getByRole("radio", { name: "6:00 pm" }).check({ force: true });
  await dialog.getByRole("button", { name: "Change time" }).click();
  await expect(dialog.getByRole("status")).toContainText("Your session is now on");
  await dialog.getByRole("button", { name: "Close" }).last().click();
  await expect(note.getByRole("heading", { name: /6:00 pm$/ })).toBeVisible();

  await note.getByRole("button", { name: "Change" }).click();
  await dialog.getByRole("button", { name: "Cancel session" }).click();
  await dialog.getByRole("button", { name: /^(Yes, )?cancel/i }).click();
  await expect(dialog.getByRole("status")).toBeVisible();
  expect((await world.bookingRow(b.id)).status).toBe("cancelled");
  await dialog.getByRole("button", { name: "Close" }).last().click();
  await expect(page.getByRole("heading", { name: "Nothing booked yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Past sessions/ })).toBeVisible();
});

test("a finger that slips a little still opens the page, once", async ({ world, browser, baseURL, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium lets a test move a finger");
  const phone = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await world.logIn(phone, await world.patient("Asha Example"), baseURL!);
  const page = await phone.newPage();
  await page.goto("/account");
  const tab = page.locator(".phone-bar").getByRole("link", { name: "Home" });
  const box = (await tab.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const client = await phone.newCDPSession(page);
  let opened = 0;
  // Count actual document navigations (Next.js calls history.replaceState on hydration, which also fires framenavigated).
  page.on("request", (req) => { if (req.isNavigationRequest() && req.frame() === page.mainFrame()) opened++; });
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", dx = 0) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y }] });
  // A long slide is not a tap.
  await touch("touchStart");
  await touch("touchMove", 60);
  await touch("touchEnd");
  await page.waitForTimeout(400);
  expect(opened).toBe(0);
  await touch("touchStart");
  await touch("touchMove", 17);
  await touch("touchEnd");
  await expect(page).toHaveURL("/");
  await page.waitForTimeout(400);
  expect(opened).toBe(1);
  await phone.close();
});

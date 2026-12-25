import { eq, like } from "drizzle-orm";
import { clinicSetting, topic } from "../../db/schema";
import { at, expect, test } from "./world";

test("what the admin saves under Settings is on the website and in the booking rules", async ({ page, world, context, browser, baseURL }) => {
  const [row] = await world.db.select().from(clinicSetting);
  let before: { street: string; maps: string } | undefined;
  let label = `Topic ${world.tag}`;
  const patient = await world.patient("Asha Example");
  const b = await world.booking({ startsAt: at(2, "23:00"), patientId: patient });
  const own = await browser.newContext({ baseURL });
  await world.logIn(own, patient, baseURL!);
  const visitor = await own.newPage();
  await world.logIn(context, world.coordinator, baseURL!);
  try {
    await page.goto("/coordinator/settings");
    const contact = page.getByRole("region", { name: "Address and phone" });
    const maps = contact.getByLabel("Google Maps link");
    before = { street: await contact.getByLabel("Building and street").inputValue(), maps: await maps.inputValue() };
    await maps.fill("http://evil.example.com");
    await contact.getByRole("button", { name: "Save" }).click();
    await expect(maps).toHaveAttribute("aria-invalid", "true");
    await contact.getByLabel("Building and street").fill("Made-up building 7");
    await maps.fill("https://maps.app.goo.gl/madeup");
    await contact.getByRole("button", { name: "Save" }).click();
    await expect(contact.getByText("Saved. It is on the website now.")).toBeVisible();

    const hours = page.getByRole("region", { name: "Opening hours and payment" });
    await hours.getByLabel("Opening hours").fill("Monday to Friday, 5 pm to 9 pm");
    await hours.getByRole("button", { name: "Save" }).click();
    await expect(hours.getByText("Saved. It is on the website now.")).toBeVisible();

    // Every page picks it up, the ones that were built ahead too.
    for (const path of ["/", "/fees", "/book"]) {
      await expect.poll(async () => { await visitor.goto(path); return visitor.locator("footer").innerText(); }, { message: path }).toContain("Made-up building 7");
    }
    await visitor.goto("/");
    await expect(visitor.locator("#clinic a.maps-link")).toHaveAttribute("href", "https://maps.app.goo.gl/madeup");
    await visitor.goto("/services");
    await expect(visitor.getByText("Monday to Friday, 5 pm to 9 pm").first()).toBeVisible();

    // A session in two days can be changed under the old rule, and no longer under the new one.
    await visitor.goto(`/account/bookings/${b.id}`);
    await expect(visitor.getByRole("button", { name: "Cancel session" })).toBeVisible();
    const rule = page.getByRole("region", { name: "Changing and cancelling" });
    await rule.getByLabel("Patients can change or cancel online").selectOption({ label: "Until 3 days before" });
    await rule.getByRole("button", { name: "Save" }).click();
    await expect(rule.getByText("Saved. It is on the website now.")).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(visitor.getByRole("button", { name: "Cancel session" })).toHaveCount(0);

    // Topics: a new one is there for therapists at once, and for patients when a therapist has it.
    const topics = page.getByRole("region", { name: "Topics" });
    const row = topics.getByRole("listitem").filter({ hasText: label });
    await expect(topics.getByRole("textbox")).toHaveCount(0); // the box to write in opens only when it is asked for
    await topics.getByRole("button", { name: "Add a topic" }).click();
    await topics.getByLabel("New topic").fill(label);
    await topics.getByRole("button", { name: "Add", exact: true }).click();
    await expect(row).toContainText("No therapist has it");
    await expect(topics.getByRole("textbox")).toHaveCount(0);
    await visitor.goto("/book");
    await expect(visitor.getByRole("checkbox").first()).toBeVisible();
    await expect(visitor.getByRole("checkbox", { name: label })).toHaveCount(0);

    // Removed, put back, given other words, and removed for good.
    const dialog = page.getByRole("dialog");
    const remove = async () => {
      await topics.getByRole("button", { name: `Remove ${label}` }).click();
      await dialog.getByRole("button", { name: "Remove", exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(topics.getByRole("button", { name: `Remove ${label}` })).toHaveCount(0);
    };
    await remove();
    const removed = topics.getByText(/^Removed topics \(\d+\)$/);
    await removed.click();
    await topics.getByRole("button", { name: `Put back ${label}` }).click();
    await topics.getByRole("button", { name: `Change the words of ${label}` }).click();
    await dialog.getByLabel("Topic", { exact: true }).fill(`${label} b`);
    await dialog.getByRole("button", { name: "Save" }).click();
    label = `${label} b`;
    await remove();
    if (!(await row.isVisible())) await removed.click();
    await topics.getByRole("button", { name: `Delete ${label}` }).click();
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row).toHaveCount(0);
    expect(await world.db.select().from(topic).where(eq(topic.label, label))).toEqual([]);

    // The patients' own words: the box is there, and gone once it is switched off.
    const box = visitor.getByLabel(/in your own words/i);
    const askForIt = async () => {
      await visitor.goto("/book");
      await visitor.getByRole("checkbox", { name: "Something else, or not sure" }).check();
      await expect(visitor.getByRole("checkbox", { name: "Something else, or not sure" })).toBeChecked();
    };
    await askForIt();
    await expect(box).toBeVisible();
    const own = topics.getByRole("switch", { name: /own words/ });
    await own.click();
    await expect(own).not.toBeChecked();
    await askForIt();
    await expect(box).toHaveCount(0);

    await page.goto("/coordinator/changes");
    for (const text of ["Clinic settings changed", "Topic added", "Topic removed", "Topic put back", "Topic deleted"]) await expect(page.getByText(text).first()).toBeVisible();
  } finally {
    if (before) {
      // Saved once more by hand, so that the pages that are built ahead forget the made-up words too.
      await page.goto("/coordinator/settings");
      const contact = page.getByRole("region", { name: "Address and phone" });
      await contact.getByLabel("Building and street").fill(before.street);
      await contact.getByLabel("Google Maps link").fill(before.maps);
      await contact.getByRole("button", { name: "Save" }).click();
      await expect(contact.getByText("Saved. It is on the website now.")).toBeVisible();
      await expect.poll(async () => { await visitor.goto("/"); return visitor.locator("footer").innerText(); }).not.toContain("Made-up building 7");
    }
    if (row) await world.db.update(clinicSetting).set(row).where(eq(clinicSetting.id, row.id));
    else await world.db.delete(clinicSetting);
    await world.db.delete(topic).where(like(topic.label, `Topic ${world.tag}%`));
    await own.close();
  }
});

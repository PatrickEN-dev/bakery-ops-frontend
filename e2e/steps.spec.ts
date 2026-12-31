import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { confirmStep, isPhone, openMenuOnPhone, type } from "./steps";

const PRODUCTION = "/en/production";
const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true });
const step = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const section = (page: Page, name: string) => page.locator("details", { hasText: name });

async function pick(page: Page) {
  await page.goto(PRODUCTION);
  await confirmStep(page, "Confirm picking");
  await expect(step(page, "Count what was made")).toBeVisible();
}

async function measure(page: Page, cart: number, reading: string, save: string) {
  await page.goto(`${PRODUCTION}/oven?item=cart-${cart}`);
  const editor = page.getByRole("dialog", { name: `Rack ${cart}` });
  await editor.getByRole("textbox").fill(reading);
  await button(editor, save).click();
}

async function stopRack(page: Page, cart: number, dough: string) {
  await measure(page, cart, dough, "Send to the cold room");
  await button(page, "Keep it stopped").click();
  await expect(page.getByText(`Rack ${cart} saved.`)).toBeVisible();
}

async function stopOven(page: Page) {
  await page.goto(`${PRODUCTION}/oven?item=stop`);
  await page.getByRole("radio", { name: "Both ovens" }).click({ force: true });
  await page.getByRole("radio", { name: "Power cut" }).click({ force: true });
  await button(page, "Mark as stopped").click();
  await expect(page.getByText("Stop saved.")).toBeVisible();
}

async function block(page: Page, cart: number) {
  await page.goto(`${PRODUCTION}?item=lost-cart-${cart}`);
  const editor = page.getByRole("dialog", { name: `Lost from rack ${cart}` });
  await editor.getByRole("radio", { name: "Suspicion of contamination" }).click({ force: true });
  await button(editor, "Save loss").click();
  await expect(page.getByText(/^Written down: 480 breads/)).toBeVisible();
}

async function count(page: Page) {
  await confirmStep(page, "Confirm production");
  await expect(step(page, "Check what ships")).toBeVisible();
}

async function closeNight(page: Page) {
  await confirmStep(page, "Confirm and close the night");
  await expect(step(page, "Night closed, no rack was written down")).toBeVisible();
}

test("a rack that stopped is asked about before the count is confirmed", async ({ page }) => {
  await pick(page);
  await stopRack(page, 2, "29");
  await page.goto(PRODUCTION);
  await button(page, "Confirm production").click();
  const question = page.getByRole("dialog", { name: /^Rack 2 stopped with the dough at 29 °C/ });
  await question.getByRole("link", { name: "See rack 2" }).click();
  await expect(page.getByRole("dialog", { name: "Rack 2" })).toContainText("Stopped: 29 °C");

  await page.goto(PRODUCTION);
  await button(page, "Confirm production").click();
  await button(question, "It was lost").click();
  const editor = page.getByRole("dialog", { name: "Lost from rack 2" });
  await expect(editor.getByLabel("How many?")).toHaveValue("480");
  await editor.getByRole("radio", { name: "Burned" }).click({ force: true });
  await button(editor, "Save loss").click();
  await expect(page.getByLabel("French roll made", { exact: true })).toHaveValue("3,420");
  await count(page);
});

test("the count can be confirmed with the oven and a rack still stopped", async ({ page }) => {
  await pick(page);
  await stopOven(page);
  await page.goto(PRODUCTION);
  await button(page, "Confirm production").click();
  const oven = page.getByRole("dialog", { name: "The oven stopped at 12:00 PM. Is it back?" });
  await oven.getByRole("link", { name: "Mark that it is back" }).click();
  await expect(page).toHaveURL(/\/production\/oven\?item=stop-/);

  await stopRack(page, 3, "20");
  await page.goto(PRODUCTION);
  await button(page, "Confirm production").click();
  const several = page.getByRole("dialog", { name: "Look at what is stopped before you confirm" });
  await expect(several.getByRole("listitem")).toHaveCount(2);
  await button(several, "Go back").click();
  await expect(several).toHaveCount(0);
  await button(page, "Confirm production").click();
  await button(several, "Confirm anyway").click();
  await expect(step(page, "Check what ships")).toBeVisible();
});

test("suspect bread can only be thrown away or kept apart", async ({ page }) => {
  await pick(page);
  await button(page, "Write down lost bread").click();
  const editor = page.getByRole("dialog", { name: "Lost bread" });
  const places = editor.getByLabel("Where does it go?").getByRole("option");
  await editor.getByRole("radio", { name: "Burned" }).click({ force: true });
  await expect(places).toHaveText(["Trash", "Breadcrumbs", "Sold loose", "Donation", "Kept apart, blocked"]);
  await editor.getByRole("radio", { name: "Dough went wrong" }).click({ force: true });
  await expect(places).toHaveText(["Trash", "Breadcrumbs", "Kept apart, blocked"]);
  await editor.getByRole("radio", { name: "Suspicion of contamination" }).click({ force: true });
  await expect(places).toHaveText(["Trash", "Kept apart, blocked"]);
});

test("a blocked lot stays on Home until somebody decides", async ({ page }) => {
  const lot = page.getByRole("link", { name: /^Lot 1208-02 blocked: 480 breads/ });
  await pick(page);
  await block(page, 2);
  await count(page);
  await page.goto("/en");
  await lot.click();
  const panel = page.getByRole("dialog", { name: "Lot 1208-02" });
  await expect(panel).toContainText("Look also at racks 3, 4, 5, 14, 15, 16, 17, and 18");
  await button(panel, "Save decision").click();
  await expect(panel.getByText("Choose what was decided.")).toBeVisible();
  await panel.getByRole("radio", { name: "Thrown away" }).click({ force: true });
  await button(panel, "Save decision").click();
  await expect(page.getByText("Lot 1208-02: thrown away.")).toBeVisible();
  await button(page, "Undo").click();
  await expect(page.getByText("Change undone.")).toBeVisible();

  await page.goto("/en");
  await lot.click();
  await panel.getByRole("radio", { name: "Released" }).click({ force: true });
  await button(panel, "Save decision").click();
  await expect(page.getByText("Lot 1208-02: released.")).toBeVisible();
  await page.goto("/en");
  await expect(step(page, "Needs attention")).toBeVisible();
  await expect(lot).toHaveCount(0);
});

test("a lot released during the count goes back to the count", async ({ page }) => {
  await pick(page);
  await block(page, 2);
  await expect(page.getByLabel("French roll made", { exact: true })).toHaveValue("3,420");
  await page.goto("/en");
  await page.getByRole("link", { name: /^Lot 1208-02 blocked/ }).click();
  await page.getByRole("radio", { name: "Released" }).click({ force: true });
  await button(page, "Save decision").click();
  await expect(page.getByLabel("French roll made", { exact: true })).toHaveValue("3,900");
});

test("the hour and the driver of a route are kept, also on the delivery note", async ({ page }) => {
  await pick(page);
  await count(page);
  await expect(button(page, "It left")).toHaveCount(3);
  await button(page, "It left").first().click();
  await expect(page.getByText("left at 12:00 PM")).toBeVisible();
  await button(page, "Undo").click();
  await expect(button(page, "It left")).toHaveCount(3);

  await button(page, "It left").first().click();
  await button(page, "Driver").click();
  const editor = page.getByRole("dialog", { name: "4:30 AM route" });
  await editor.getByLabel("Driver").fill("Caio");
  await editor.getByLabel("Left at").fill("04:35");
  await button(editor, "Save departure").click();
  await page.reload();
  await expect(page.getByText("left at 4:35 AM, with Caio")).toBeVisible();

  await page.goto(`${PRODUCTION}/delivery-notes?route=route-1`);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText(/^Driver\s*Caio$/).first()).toBeVisible();
  await expect(page.getByText(/^Left at\s*4:35 AM$/).first()).toBeVisible();
});

test("the closed night keeps the departures, the cleaning and who closed it", async ({ page }) => {
  await page.goto(PRODUCTION);
  await page.getByLabel("Confirmed by").fill("Ana");
  await confirmStep(page, "Confirm picking");
  await expect(page.getByText("Confirmed by Ana")).toBeVisible();
  await expect(page.getByLabel("Confirmed by")).toHaveValue("");
  await button(page, "I am Ana").click();
  await expect(page.getByLabel("Confirmed by")).toHaveValue("Ana");
  await type(page.getByLabel("Confirmed by"), " Lua");
  await count(page);
  await button(page, "Fix").click();
  await expect(step(page, "Count what was made")).toBeVisible();
  await expect(page.getByText("Confirmed by Ana Lua")).toHaveCount(0);
  await count(page);
  await button(page, "I am Ana Lua").click();
  await closeNight(page);
  await expect(page.getByText("Closed by Ana Lua.")).toBeVisible();

  await expect(button(page, "It left")).toHaveCount(0);
  await section(page, "Departure of the routes").locator("summary").click();
  await button(page, "It left").last().click();
  await expect(section(page, "Departure of the routes")).toContainText("1 of 3");
  await section(page, "Cleaning").locator("summary").click();
  await page.getByLabel("Oven", { exact: true }).click();
  await expect(page.getByText("done at 12:00 PM")).toBeVisible();
  await page.reload();
  await expect(section(page, "Departure of the routes")).toContainText("1 of 3");
  await expect(section(page, "Cleaning")).toContainText("1 of 3");
  await section(page, "Cleaning").locator("summary").click();
  await page.getByLabel(/^Oven/).click();
  await expect(section(page, "Cleaning")).toContainText("0 of 3");
});

test("the night prints as one clean sheet", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => document.documentElement.setAttribute("data-printed", "");
  });
  await page.goto(PRODUCTION);
  if (isPhone(page)) await section(page, "What to make").locator("summary").click();
  await button(page, "Print").click();
  await expect(page.locator("html[data-printed]")).toHaveCount(1);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("row", { name: /^Mozzarella pizza 40 1 dough\. It takes water 4\.80 kg/ })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: /^Tomato sauce\s*3\.20\skg$/ })).toBeVisible();
});

test("restoring the demo forgets who confirms", async ({ page }) => {
  await page.goto(PRODUCTION);
  await page.getByLabel("Confirmed by").fill("Ana");
  await confirmStep(page, "Confirm picking");
  await expect(page.getByText("Confirmed by Ana")).toBeVisible();
  await openMenuOnPhone(page);
  await button(page, "Demo data").click();
  await button(page, "Restore initial data").click();
  await button(page, "Restore").click();
  await page.goto(PRODUCTION);
  await expect(page.getByLabel("Confirmed by")).toHaveValue("");
});

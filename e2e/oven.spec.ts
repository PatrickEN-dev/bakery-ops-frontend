import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { confirmStep, type } from "./steps";

const at = (clock: string) => new Date(`2026-08-${clock}:00-03:00`);
const answer = (page: Page, text: string) => page.getByRole("heading", { level: 2, name: text });

async function startTheNight(page: Page) {
  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await expect(page.getByRole("button", { name: "Confirm production" })).toBeVisible();
  await page.goto("/en/production/oven");
}

async function openRack(page: Page, number: number): Promise<Locator> {
  await page.getByRole("button", { name: new RegExp(`^(Change|See) .*rack ${number} `, "i") }).press("Enter");
  const panel = page.getByRole("dialog", { name: `Rack ${number}`, exact: true });
  await panel.waitFor();
  return panel;
}

async function measure(page: Page, rack: number, celsius: string, button: string) {
  const panel = await openRack(page, rack);
  await type(panel.getByRole("textbox"), celsius);
  await panel.getByRole("button", { name: button }).press("Enter");
}

async function bakeRack(page: Page, rack: number) {
  await measure(page, rack, "23", "Send to the cold room");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await measure(page, rack, "97", "Send to cool");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

const openSection = (panel: Locator, name: string) =>
  panel.locator("summary", { hasText: new RegExp(`^${name}$`) }).press("Enter");

async function openSettings(page: Page, section: string): Promise<Locator> {
  await page.getByRole("button", { name: /Ovens and routes/ }).press("Enter");
  const panel = page.getByRole("dialog", { name: "Ovens and routes" });
  await openSection(panel, section);
  return panel;
}

async function expectAccessibleAndNarrow(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

test("the screen says when to start the doughs and the oven, and the hours follow the settings", async ({ page }) => {
  await page.goto("/en/production/oven");
  await expect(answer(page, "The oven starts at 11:00 PM")).toBeVisible();
  await expect(page.getByText("Start the doughs at 1:00 PM and turn on the oven at 10:20 PM.")).toBeVisible();
  await expectAccessibleAndNarrow(page);

  await page.getByRole("button", { name: /Ovens and routes/ }).press("Enter");
  const panel = page.getByRole("dialog", { name: "Ovens and routes" });
  await type(panel.getByLabel("Minutes to heat the oven"), "60");
  await expect(panel.getByText("turn it on at 10:00 PM")).toBeVisible();
  await openSection(panel, "Dough");
  await type(panel.getByLabel("Minutes for each dough in the mixer"), "20");
  await panel.getByRole("button", { name: "Save", exact: true }).press("Enter");
  const start = page.getByText("Start the doughs at 12:38 PM and turn on the oven at 10:00 PM.");
  await expect(start).toBeVisible();
  await page.reload();
  await expect(start).toBeVisible();
});

test("each bread has its own program, and a loaf that cools for longer goes in earlier", async ({ page }) => {
  await page.goto("/en/production/oven");
  const panel = await openSettings(page, "Each bread");
  const loaf = panel.locator("details details", { hasText: "White loaf" });
  await expect(loaf.getByLabel("White loaf: Minutes to cool")).toBeHidden();
  await loaf.locator("summary").press("Enter");
  await type(loaf.getByLabel("White loaf: Oven, in °C"), "0");
  await expect(loaf.getByRole("alert")).toContainText("Type at least 1.");
  await type(loaf.getByLabel("White loaf: Oven, in °C"), "200");
  await type(loaf.getByLabel("White loaf: Minutes to cool"), "240");
  await expect(loaf.locator("summary")).toContainText("32 min at 200 °C, cools for 4 h");
  await expectAccessibleAndNarrow(page);
  await panel.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(answer(page, "The oven starts at 10:30 PM")).toBeVisible();
  await page.reload();
  const rack = await openRack(page, 1);
  await expect(rack).toContainText("into oven 1 at 10:30 PM: 200 °C, 32 min");
  await rack.getByRole("button", { name: "Close" }).press("Enter");
  await expect(rack).toHaveCount(0);
});

test("racks that are not enough show in the oven and on Home until it is undone", async ({ page }) => {
  await page.goto("/en/production/oven?item=plant");
  const panel = page.getByRole("dialog", { name: "Ovens and routes" });
  await openSection(panel, "Racks");
  await type(panel.getByLabel("Racks", { exact: true }), "18");
  await panel.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(answer(page, "3 racks missing tonight")).toBeVisible();
  await expect(page.getByText("The night uses 21 and the bakery has 18.")).toBeVisible();

  const home = await page.context().newPage();
  await home.clock.setFixedTime(at("12T12:00"));
  await home.goto("/en");
  await home.getByRole("link", { name: "3 racks missing tonight" }).press("Enter");
  await expect(answer(home, "3 racks missing tonight")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).press("Enter");
  for (const window of [page, home]) await expect(answer(window, "The oven starts at 11:00 PM")).toBeVisible();
});

test("a rack says until when its dough goes to the cold, and keeps every reading with its hour", async ({ page }) => {
  await startTheNight(page);
  const panel = await openRack(page, 1);
  await expect(panel.getByText("into the cold by 1:30 PM")).toBeVisible();
  await expect(panel.getByText("into oven 1 at 11:00 PM: 190 °C, 32 min")).toBeVisible();
  await panel.getByRole("button", { name: "Cancel" }).press("Enter");

  await measure(page, 1, "26", "Send to the cold room");
  await page.getByRole("button", { name: "Keep it stopped" }).press("Enter");
  await page.clock.setFixedTime(at("12T15:10"));
  await measure(page, 1, "23", "Send to the cold room");
  await expect(page.getByText("Rack 1 saved.")).toBeVisible();
  await page.reload();
  const readings = (await openRack(page, 1)).getByRole("listitem");
  await expect(readings.filter({ hasText: "26 °C, not sent to the cold" })).toContainText("12:00 PM");
  await expect(readings.filter({ hasText: "Dough ready, 23 °C" })).toContainText("3:10 PM");
  await expect(page.getByText("rests only 6 h 20 min in the cold")).toBeVisible();
  await expectAccessibleAndNarrow(page);
});

test("the cold room keeps a reading after a reload, asks about a wrong one and shows it on Home", async ({ page }) => {
  await startTheNight(page);
  const write = page.getByRole("button", { name: "Log the rooms" });
  const panel = page.getByRole("dialog", { name: "Cold room and proofing room", exact: true });
  const field = panel.getByLabel("Temperature of the cold room, in °C");
  const save = panel.getByRole("button", { name: "Save", exact: true });

  await write.press("Enter");
  await expect(field).toBeFocused();
  await save.press("Enter");
  await expect(panel.getByRole("alert")).toContainText("Type the temperature.");
  await type(field, "8");
  await save.press("Enter");
  const question = page.getByRole("dialog", { name: "Cold room at 8 °C: is it right?" });
  await expectAccessibleAndNarrow(page);
  await question.getByRole("button", { name: "Fix the number" }).press("Enter");
  await expect(question).toHaveCount(0);
  await save.press("Enter");
  await question.getByRole("button", { name: "Yes, save it" }).press("Enter");
  await expect(page.getByText("Cold room at 8 °C, at 12:00 PM. It should be from 3 to 5 °C.")).toBeVisible();

  await page.goto("/en");
  await page.getByRole("link", { name: "Cold room at 8 °C, at 12:00 PM" }).press("Enter");
  await expect(field).toBeFocused();
  await type(field, "4");
  await save.press("Enter");
  await expect(page.getByText("Cold room at 4 °C, at 12:00 PM.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(page.getByText("Cold room at 8 °C, at 12:00 PM.")).toBeVisible();

  await write.press("Enter");
  await type(field, "5");
  await save.press("Enter");
  await page.reload();
  await expect(page.getByText("Cold room at 5 °C, at 12:00 PM.")).toBeVisible();
  await page.goto("/en");
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cold room/ })).toHaveCount(0);
});

test("a rack only goes in front of another one after a question", async ({ page }) => {
  await startTheNight(page);
  await measure(page, 5, "23", "Send to the cold room");
  await expect(page.getByText("Rack 5 saved.")).toBeVisible();
  await measure(page, 5, "97", "Send to cool");
  const question = page.getByRole("dialog", { name: "Let rack 5 go first?" });
  await expect(question).toContainText("Rack 1 has not been in the oven yet.");
  await question.getByRole("button", { name: "Go back" }).press("Enter");
  await expect(question).toHaveCount(0);
  await page.getByRole("button", { name: "Send to cool" }).press("Enter");
  await question.getByRole("button", { name: "Let it go first" }).press("Enter");
  await expect(page.getByText("1 rack cooling.")).toBeVisible();
  await bakeRack(page, 1);
  await expect(page.getByText("2 racks cooling.")).toBeVisible();
});

test("the screen follows the clock by itself, and Home names the route that will be late", async ({ page }) => {
  await page.clock.install({ time: at("12T23:33") });
  await startTheNight(page);
  await bakeRack(page, 2);
  await bakeRack(page, 1);
  await expect(page.getByText("2 racks cooling")).toBeVisible();
  await expect(answer(page, "The oven is on time")).toBeVisible();

  await page.clock.fastForward("30:00");
  await expect(answer(page, "Rack 3 is")).toContainText(/Rack 3 is \d+\smin late/);
  await expect(page.getByText(/2 racks cooling, the oldest for 3\d\smin\./)).toBeVisible();
  await page.clock.fastForward("02:00:00");
  await expect(answer(page, "4 routes leave late")).toBeVisible();
  await expect(page.getByText(/^The 5:50\sAM route is 1\sh \d+\smin late\.$/)).toBeVisible();
  await expect(page.getByText("It is past the time to pack.")).toBeVisible();
  await expectAccessibleAndNarrow(page);

  await page.goto("/en");
  const warning = page.getByRole("link", { name: /^The 4:30\sAM route is \d+\smin late, and 3 more routes/ });
  await expect(warning).toContainText(/Rack 3 is 2\sh \d+\smin late\./);
  await warning.press("Enter");
  await expect(answer(page, "4 routes leave late")).toBeVisible();
});

test("a rack prints one clean sheet of equal labels", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => document.documentElement.setAttribute("data-printed", "");
  });
  await startTheNight(page);
  const panel = await openRack(page, 1);
  await panel.getByRole("button", { name: "Print labels" }).press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-printed", "");

  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(panel).toBeHidden();
  const labels = page.getByRole("list", { name: "Label" }).getByRole("listitem");
  await expect(labels).toHaveCount(21);
  for (const line of ["White loaf", "Lot 1208-01", "Made on August 12", "Best before August 20", "Contains wheat"]) {
    await expect(labels.last()).toContainText(line);
  }
  await page.emulateMedia({ media: "screen" });
  await expect(labels).toHaveCount(0);
});

test("a temperature that is not possible sends the person back to the number, not the bread to the oven", async ({
  page,
}) => {
  await startTheNight(page);
  await measure(page, 1, "23", "Send to the cold room");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await measure(page, 1, "108", "Send to cool");
  await expect(page.getByRole("heading", { name: "Bread at 108 °C: check the thermometer" })).toBeVisible();
  await page.getByRole("button", { name: "Fix the number" }).press("Enter");
  await expect(page.getByRole("dialog").getByRole("textbox")).toBeFocused();
});

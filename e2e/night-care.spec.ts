import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { confirmStep, isPhone, openEditor, type } from "./steps";

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

test("a dough out of its measure says so, stays after a reload and can be undone", async ({ page }) => {
  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  const list = page.locator("details", { hasText: "What to make" });
  if (isPhone(page)) await list.locator("summary").click();
  const bread = page.getByRole("button", { name: /^See French roll/ });
  await bread.press("Enter");
  const panel = page.getByRole("dialog", { name: "French roll dough" });
  await panel.getByRole("button", { name: "Dough is ready" }).first().press("Enter");
  await expect(panel).toContainText("fills racks 2, 3, and 4");
  await type(panel.getByLabel("Temperature of the dough, in °C"), "28");
  await panel.getByLabel("Who made it").fill("Ana");
  await expectAccessible(page);
  await panel.getByRole("button", { name: "Save dough" }).press("Enter");
  const reading = panel.getByText("28 °C at 12:00 PM, by Ana. It should be from 22 to 24 °C.");
  await expect(reading).toBeVisible();
  await panel.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(reading).toHaveCount(0);
  await panel.getByRole("button", { name: "Dough is ready" }).first().press("Enter");
  await type(panel.getByLabel("Temperature of the dough, in °C"), "28");
  await panel.getByLabel("Who made it").fill("Ana");
  await panel.getByRole("button", { name: "Save dough" }).press("Enter");
  await expect(reading).toBeVisible();
  await page.reload();
  await expect(reading).toBeVisible();
  await page.keyboard.press("Escape");
  if (isPhone(page)) await list.locator("summary").click();
  await expect(bread).toContainText("1 of 3 doughs made, 1 out of range");
});

test("the oven screen tells what each part of the bakery can take tonight", async ({ page }) => {
  await page.goto("/en/production/oven");
  await page.getByRole("button", { name: /Room for tonight/ }).press("Enter");
  const panel = page.getByRole("dialog", { name: "Room for tonight" });
  for (const part of ["Mixer", "Shaping", "Racks", "Cold room", "Oven", "Cooling racks", "Packing"]) {
    await expect(panel.getByText(part, { exact: true })).toBeVisible();
  }
  await expect(panel).toContainText("21 of 40");
  await expectAccessible(page);
});

test("the cleaning of the cold room counts from the day it was done", async ({ page }) => {
  await page.goto("/en/production/oven");
  const care = page.getByRole("button", { name: /Cold room cleaning/ });
  await expect(care).toContainText("Sunday, August 16");
  await care.press("Enter");
  const panel = page.getByRole("dialog", { name: "Cold room cleaning" });
  await panel.getByRole("button", { name: "Done today" }).press("Enter");
  await expect(panel.getByText("Written down as done today.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(care).toContainText("Wednesday, August 19");
  await page.reload();
  await expect(care).toContainText("Wednesday, August 19");
});

test("bread that came back with a defect leads to its lots", async ({ page }) => {
  await page.goto("/en/orders/leftovers");
  const customer = "Restaurante Trilho Manso";
  const editor = await openEditor(page, customer);
  await type(editor.getByLabel("How many were left, Ciabatta"), "12");
  await editor.getByRole("button", { name: "Was any bread moldy or damaged?" }).press("Enter");
  await type(editor.getByLabel("How many were moldy or damaged, Ciabatta"), "5");
  await expectAccessible(page);
  const lot = editor.getByRole("link", { name: /^1008-\d\d$/ }).first();
  await expect(lot).toBeVisible();
  await editor.getByRole("button", { name: "Save leftovers" }).press("Enter");
  await expect(editor).toHaveCount(0);
  await openEditor(page, customer);
  await lot.press("Enter");
  await expect(page.getByRole("heading", { name: /^Ciabatta, lot 1008-\d\d$/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Who received it" })).toBeVisible();
});

test("the production targets say what was reached and in how many nights", async ({ page }) => {
  await page.goto("/en/results?topic=production&days=28");
  const targets = page.getByRole("region", { name: "4 of 6 targets reached" });
  await expect(targets.getByText("Counting 14 of 24 nights.")).toBeVisible();
  await expect(targets.getByRole("listitem")).toHaveCount(6);
  await expect(targets.getByRole("listitem").filter({ hasText: "Off target" })).toHaveCount(2);
  await expect(page.getByRole("tab", { name: /^Production/ })).toHaveAttribute("aria-selected", "true");
  await expectAccessible(page);
});

import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const NIGHTS = "/en/production/next-nights";

async function openWorkDays(page: Page) {
  await page.getByRole("button", { name: "Production days", exact: true }).press("Enter");
  const panel = page.getByRole("dialog", { name: "Production days" });
  await panel.waitFor();
  return panel;
}

const nights = (page: Page) => page.getByRole("list", { name: "Breads to bake each night" }).getByRole("listitem");

test("a bakery that works on Sunday gets a Sunday night, and can undo it", async ({ page }) => {
  await page.goto(NIGHTS);
  await expect(nights(page)).toHaveCount(6);
  await expect(page.getByText("No production on Sunday.")).toBeVisible();

  const panel = await openWorkDays(page);
  await expect(panel.getByText("It counts from the night of Thursday, August 13 on.")).toBeVisible();
  await panel.getByRole("checkbox", { name: "Sunday" }).press("Space");
  await panel.getByRole("button", { name: "Save production days" }).press("Enter");
  await expect(panel).toHaveCount(0);
  await expect(page.getByText("Production days saved.")).toBeVisible();
  await expect(nights(page)).toHaveCount(7);
  await expect(nights(page).filter({ hasText: "Sunday" })).toHaveCount(1);
  await expect(page.getByText("No production on Sunday.")).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(page.getByText("Change undone.")).toBeVisible();
  await expect(nights(page)).toHaveCount(6);
});

test("the panel refuses a week without the next night, an empty date and a repeated one", async ({ page }) => {
  await page.goto(NIGHTS);
  const panel = await openWorkDays(page);
  const save = panel.getByRole("button", { name: "Save production days" });
  const thursday = panel.getByRole("checkbox", { name: "Thursday" });
  await thursday.press("Space");
  await expect(panel.getByRole("alert")).toContainText("The night of Thursday, August 13 has to happen");
  await save.press("Enter");
  await expect(thursday).toBeFocused();
  await thursday.press("Space");
  await expect(panel.getByRole("alert")).toHaveCount(0);

  const add = panel.getByRole("button", { name: "Add a date" });
  const dates = panel.getByLabel("Date", { exact: true });
  await add.press("Enter");
  await expect(dates).toBeFocused();
  await save.press("Enter");
  await expect(panel.getByRole("alert")).toHaveText("Choose the date.");
  await dates.fill("2026-08-14");
  await add.press("Enter");
  await dates.nth(1).fill("2026-08-14");
  await expect(panel.getByRole("alert")).toHaveText("This date is already on the list.");
  await panel.getByRole("button", { name: "Take August 14 off the list" }).nth(1).press("Enter");
  await expect(add).toBeFocused();
  await save.press("Enter");

  await expect(page.getByText("Production days saved.")).toBeVisible();
  await expect(nights(page).filter({ hasText: "Friday" }).filter({ hasText: "Aug 14" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("No production on Friday and on Sunday.")).toBeVisible();
});

test("a holiday of the city asks for a look at the plan", async ({ page }) => {
  await page.goto(NIGHTS);
  const panel = await openWorkDays(page);
  await panel.getByRole("button", { name: "Add a date" }).press("Enter");
  await panel.getByLabel("Date", { exact: true }).fill("2026-08-18");
  await panel.getByLabel("On this date").selectOption({ label: "It is a holiday in the city" });
  await panel.getByRole("button", { name: "Save production days" }).press("Enter");
  await expect(nights(page).filter({ hasText: "Aug 17" })).toContainText("Holiday on Tuesday");
});

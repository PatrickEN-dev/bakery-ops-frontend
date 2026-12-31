import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { confirmStep } from "./steps";

const seeNight = (page: Page, date: string) => page.getByRole("button", { name: new RegExp(`^See .*${date}`) });

async function openNight(page: Page, date: string) {
  await seeNight(page, date).press("Enter");
  const panel = page.getByRole("dialog", { name: new RegExp(date) });
  await panel.waitFor();
  return panel;
}

const findLot = (page: Page, lot: string) => page.getByLabel("Find a lot").fill(lot);

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

test("the last 14 nights are one link away from tonight", async ({ page }) => {
  await page.goto("/en/production");
  await page.getByRole("link", { name: "Past nights" }).click();
  await expect(page).toHaveURL(/\/en\/production\/past-nights$/);
  const nights = page.getByRole("list", { name: "Closed nights" }).getByRole("listitem");
  await expect(nights).toHaveCount(14);
  await expect(nights.first()).toContainText("August 11");
  await expect(nights.filter({ hasText: "got less" })).toHaveCount(3);
  await page.getByRole("link", { name: "Back to the night" }).click();
  await expect(page.getByRole("heading", { name: "Pick the ingredients" })).toBeVisible();
});

test("a night tells what was made, lost and missing, and what the racks went through", async ({ page }) => {
  await page.goto("/en/production/past-nights");
  const panel = await openNight(page, "July 31");
  for (const fact of ["Picked", "Made", "Shipped", "Sold"]) {
    await expect(panel.getByText(fact, { exact: true })).toBeVisible();
  }
  await expect(panel.getByText("Refeitório Usina Andaluz")).toBeVisible();
  await expect(panel.getByText("Burned, trash").first()).toBeHidden();
  await panel.getByText(/^Lost: R\$/).click();
  await expect(panel.getByText("Burned, trash").first()).toBeVisible();
  await expect(panel.getByText("Machine problem")).toBeHidden();
  await panel.getByText("Stops: 55 min").click();
  await expect(panel.getByText("Machine problem")).toBeVisible();

  const firstRack = panel.getByRole("listitem").filter({ hasText: "3107-01" });
  await expect(firstRack).toBeHidden();
  await panel.getByText("10 of 23 racks on time").click();
  await expect(firstRack).toContainText("French roll");
  await expect(firstRack).toContainText(/Rested \d+\sh \d+\smin in the cold$/);
  await expect(firstRack).toContainText(/Oven\d\d?:\d\d\s[AP]M\d\d\s°C/);

  await expect(panel.getByText("Dispatch", { exact: true })).toBeHidden();
  await panel.getByText("Signatures, routes and cleaning").click();
  await expect(panel.getByText("Dispatch", { exact: true })).toBeVisible();
  await expect(panel.getByText(/^left at \d:\d\d\sAM, /).first()).toBeVisible();
  await expectAccessible(page);

  await page.reload();
  await expect(page.getByRole("dialog", { name: /July 31/ })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(seeNight(page, "July 31")).toBeFocused();
});

test("the delivery notes of a past night have its own lots and lead back to it", async ({ page }) => {
  await page.goto("/en/production/past-nights?item=2026-08-07");
  await page.getByRole("link", { name: "See the delivery notes" }).click();
  await expect(page).toHaveURL(/delivery-notes\?night=2026-08-07$/);
  await expect(page.getByText("Friday night, August 7. Delivery on Saturday.")).toBeVisible();
  await expect(page.getByText(/0708-01/).first()).toBeVisible();

  await page.getByRole("radio", { name: "Pickup" }).click({ force: true });
  await expect(page.getByRole("heading", { name: "Marta Luneta" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Marta Luneta" })).toBeVisible();
  await expectAccessible(page);

  await page.evaluate(() => {
    window.print = () => document.body.setAttribute("data-printed", "yes");
  });
  await page.getByRole("button", { name: "Print" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");

  await page.getByRole("link", { name: "Back to the night" }).click();
  await expect(page.getByRole("dialog", { name: /August 7/ })).toBeVisible();
});

test("a lot of a past night leads to the customers who received it, also after a reload", async ({ page }) => {
  await page.goto("/en/production/past-nights");
  await page.evaluate(() => {
    navigator.clipboard.writeText = async (text) => document.body.setAttribute("data-copied", text);
  });
  await findLot(page, "1108-05");
  await expect(page.getByRole("heading", { name: "White loaf, lot 1108-05" })).toBeVisible();
  await expect(page.getByText("Made on Tuesday night, August 11")).toBeVisible();
  await expect(page.getByRole("list", { name: "Closed nights" })).toHaveCount(0);

  await page.getByRole("button", { name: "Copy the list" }).click();
  await expect(page.getByRole("button", { name: "List copied" })).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute(
    "data-copied",
    /^White loaf, lot 1108-05\nMade on Tuesday night, August 11\n+Who received it\nSupermercado Arco do Vale: 56\n[^]*\nMade with\nWheat flour: Lot \d+, received on August \d+\n/,
  );

  await page.reload();
  await expect(page.getByLabel("Find a lot")).toHaveValue("1108-05");
  await expect(page.getByRole("heading", { name: "White loaf, lot 1108-05" })).toBeVisible();
  await expectAccessible(page);
  await findLot(page, "");
  await expect(page.getByRole("list", { name: "Closed nights" })).toBeVisible();
});

test("a lot of tonight is found, and one that does not exist gets a clear sentence", async ({ page }) => {
  await page.goto("/en/production/past-nights");
  await findLot(page, "Lot 1208-01");
  await expect(page.getByRole("heading", { name: "White loaf, lot 1208-01" })).toBeVisible();
  await expect(page.getByText("Wednesday night, August 12", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Goes to" })).toBeVisible();
  await findLot(page, "1108-99");
  await expect(page.getByText("There is no lot 1108-99. That night goes from 1108-01 to 1108-18.")).toBeVisible();
  await findLot(page, "1108");
  await expect(page.getByText("Type the rack number too, from 1108-01 to 1108-18.")).toBeVisible();
  await findLot(page, "0101-02");
  await expect(page.getByText(/^There is no lot 0101-02 since July 27\./)).toBeVisible();
});

test("the night that was just closed joins the others and stays after a reload", async ({ page }) => {
  await page.goto("/en/production");
  for (const step of ["Confirm picking", "Confirm production", "Confirm and close the night"]) {
    await confirmStep(page, step);
  }
  await page.getByRole("link", { name: "Past nights" }).click();
  await expect(seeNight(page, "August 12")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("list", { name: "Closed nights" }).getByRole("listitem")).toHaveCount(14);
  const panel = await openNight(page, "August 12");
  await expect(panel.getByText("Shipped", { exact: true })).toBeVisible();
  await expect(panel.getByText("Sold", { exact: true })).toHaveCount(0);
});

test("the export has the racks, the doughs, the rooms, the stops and the lots of the stock, and they are politely refused", async ({
  page,
}) => {
  await page.goto("/en/spreadsheets");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download everything" }).click();
  const buffer = await readFile(await (await downloading).path());
  await page.locator("input[type=file]").setInputFiles({ name: "bakery.xlsx", mimeType: "", buffer });
  const refusal = page.getByText(/from the past, only the sales still missing are taken/);
  for (const sheet of ["Racks of the night", "Doughs", "Cold room and proofing", "Stops", "Stock lots"])
    await expect(refusal).toContainText(sheet);
});

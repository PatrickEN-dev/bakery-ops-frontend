import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { choose, confirmStep, openEditor, row, type } from "./steps";

const AFTER_THE_CLOSING_TIME = new Date("2026-08-12T15:00:00-03:00");
const NEXT_DAY = new Date("2026-08-13T12:00:00-03:00");
const NIGHTS = "/en/production/next-nights";

async function setTime(page: Page, time: string) {
  await page.getByRole("button", { name: "Change the time" }).press("Enter");
  const panel = page.getByRole("dialog", { name: "Closing time of the orders" });
  await panel.getByLabel("Orders until").fill(time);
  await panel.getByRole("button", { name: "Save time" }).press("Enter");
  await expect(panel).toHaveCount(0);
}

async function typeFrenchRolls(page: Page, units: string): Promise<Locator> {
  const editor = await openEditor(page, "Mercado Lua de Quintal");
  await type(editor.getByLabel("Lua de Quintal, French roll", { exact: true }), units);
  return editor;
}

async function orderAhead(page: Page, deliveryDate: string, answer: string) {
  await page.goto("/en/orders/special-orders?item=new");
  const editor = page.getByRole("dialog", { name: "New special order" });
  await editor.getByLabel("Customer", { exact: true }).fill("Hotel Farol de Papel");
  await editor.getByLabel("Delivery", { exact: true }).fill(deliveryDate);
  await editor.getByRole("button", { name: "Add a product" }).press("Enter");
  await editor.getByRole("button", { name: "French roll", exact: true }).press("Enter");
  await type(editor.getByLabel("Units of French roll", { exact: true }), "900");
  await editor.getByRole("button", { name: "Save special order" }).press("Enter");
  await expect(editor.getByText("Choose one of the two.")).toBeVisible();
  await choose(page, answer);
  await editor.getByRole("button", { name: "Save special order" }).press("Enter");
  await expect(page.getByText("Special order saved: Hotel Farol de Papel.")).toBeVisible();
}

async function closeTheNight(page: Page) {
  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await confirmStep(page, "Confirm production");
  await confirmStep(page, "Confirm and close the night");
  await expect(page.getByRole("heading", { name: /^Night closed/ })).toBeFocused();
}

test("the closing time changes in the sentence, stays after a reload and can be undone", async ({ page }) => {
  await page.goto("/en/orders");
  await expect(page.getByText("Orders until 1:00 PM.")).toBeVisible();
  await setTime(page, "11:30");
  await expect(page.getByText("Orders closed at 11:30 AM.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(page.getByText("Orders until 1:00 PM.")).toBeVisible();
  await setTime(page, "14:00");
  await page.reload();
  await expect(page.getByText("Orders until 2:00 PM.")).toBeVisible();
});

test("a change before the closing time asks nothing", async ({ page }) => {
  await page.goto("/en/orders");
  const editor = await typeFrenchRolls(page, "900");
  await editor.getByRole("button", { name: "Save orders" }).press("Enter");
  await expect(page.getByText("Orders saved: Mercado Lua de Quintal.")).toBeVisible();
});

test("a change after the closing time asks once for that night", async ({ page }) => {
  await page.clock.setFixedTime(AFTER_THE_CLOSING_TIME);
  await page.goto("/en/orders");
  const question = page.getByRole("dialog", { name: "Orders closed at 1:00 PM. Change them anyway?" });
  const editor = await typeFrenchRolls(page, "900");
  await editor.getByRole("button", { name: "Save orders" }).press("Enter");
  await question.getByRole("button", { name: "Go back" }).press("Enter");
  await expect(question).toHaveCount(0);
  await expect(editor.getByLabel("Lua de Quintal, French roll", { exact: true })).toHaveValue("900");
  await editor.getByRole("button", { name: "Save orders" }).press("Enter");
  await question.getByRole("button", { name: "Change anyway" }).press("Enter");
  await expect(page.getByText("Orders saved: Mercado Lua de Quintal.")).toBeVisible();

  await page.reload();
  const again = await typeFrenchRolls(page, "950");
  await again.getByRole("button", { name: "Save orders" }).press("Enter");
  await expect(page.getByText("Orders saved: Mercado Lua de Quintal.")).toBeVisible();
  await expect(question).toHaveCount(0);
});

test("only the special orders of tonight ask after the closing time", async ({ page }) => {
  await page.clock.setFixedTime(AFTER_THE_CLOSING_TIME);
  await page.goto("/en/orders/special-orders");
  const later = await openEditor(page, "Marta Luneta");
  await later.getByRole("button", { name: "Cancel special order" }).press("Enter");
  await expect(page.getByText("Special order canceled: Marta Luneta.")).toBeVisible();
  const tonight = await openEditor(page, "Escola Pé de Amora");
  await tonight.getByRole("button", { name: "Cancel special order" }).press("Enter");
  const question = page.getByRole("dialog", { name: "Orders closed at 1:00 PM. Change them anyway?" });
  await question.getByRole("button", { name: "Change anyway" }).press("Enter");
  await expect(page.getByText("Special order canceled: Escola Pé de Amora.")).toBeVisible();
});

test("a spreadsheet with orders of the night asks too after the closing time", async ({ page }) => {
  await page.clock.setFixedTime(AFTER_THE_CLOSING_TIME);
  await page.goto("/en/spreadsheets");
  const orders = ["Cliente;Produto;Entrega;Quantidade", "Arco do Vale;Pão francês;13/08/2026;2.100"].join("\n");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "orders.csv", mimeType: "text/csv", buffer: Buffer.from(orders) });
  const apply = page.getByRole("button", { name: "Apply 1 change" });
  const question = page.getByRole("dialog", { name: "Orders closed at 1:00 PM. Change them anyway?" });
  await apply.press("Enter");
  await question.getByRole("button", { name: "Go back" }).press("Enter");
  await expect(question).toHaveCount(0);
  await apply.press("Enter");
  await question.getByRole("button", { name: "Change anyway" }).press("Enter");
  await expect(page.getByRole("heading", { name: "1 change applied" })).toBeFocused();
});

test("an order instead of the usual one is counted once in the plan and in the night", async ({ page }) => {
  await orderAhead(page, "2026-08-14", "Instead of the usual order");
  await expect(row(page, "Hotel Farol de Papel")).toContainText("instead of the usual order");
  await page.goto(NIGHTS);
  await expect(row(page, "Thursday")).toContainText("plus 900 breads");
  const night = await openEditor(page, "Thursday");
  await expect(
    night.getByText("Without the usual order of Hotel Farol de Papel: there is a special order instead."),
  ).toBeVisible();

  await closeTheNight(page);
  await page.clock.setFixedTime(NEXT_DAY);
  await page.goto("/en/orders");
  await expect(row(page, "Hotel Farol de Papel")).toHaveCount(1);
  await expect(row(page, "Hotel Farol de Papel")).toContainText("special order instead of the usual");
  await expect(row(page, "Hotel Farol de Papel")).toContainText("900");
});

test("an order on top of the usual one stays apart from it", async ({ page }) => {
  await orderAhead(page, "2026-08-13", "On top of the usual order");
  await page.goto("/en/orders");
  await expect(row(page, "Hotel Farol de Papel")).toHaveCount(2);
});

test("the stops of a route change place by the keyboard, and the delivery notes follow", async ({ page }) => {
  await page.goto("/en/production/oven?item=plant");
  const panel = page.getByRole("dialog", { name: "Ovens and routes" });
  await panel.getByText("Routes", { exact: true }).press("Enter");
  const up = panel.getByRole("button", { name: "Move Mercado Lua de Quintal up" });
  await up.press("Enter");
  await expect(panel.getByText("Mercado Lua de Quintal is now stop 2.")).toBeAttached();
  await expect(up).toBeFocused();
  await up.press("Enter");
  await expect(panel.getByText("Mercado Lua de Quintal is now stop 1.")).toBeAttached();
  await expect(up).toBeFocused();
  await expect(up).toBeDisabled();
  await panel.getByRole("button", { name: "Move Mercado Lua de Quintal down" }).press("Enter");
  await expect(panel.getByText("Mercado Lua de Quintal is now stop 2.")).toBeAttached();
  await panel.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(page.getByText("Ovens and routes saved.")).toBeVisible();

  await page.goto("/en/production/delivery-notes");
  const notes = page.getByRole("listitem").filter({ has: page.getByRole("table") });
  await expect(notes.nth(1)).toContainText("Mercado Lua de Quintal");
  await expect(notes.nth(1)).toContainText("Stop 2");
  await expect(notes.nth(1)).toContainText("Avenida do Moinho, 95");
});

test("a route is added, gets a customer and is removed only when it is empty", async ({ page }) => {
  await page.goto("/en/production/oven?item=plant");
  const panel = page.getByRole("dialog", { name: "Ovens and routes" });
  const openRoutes = () => panel.getByText("Routes", { exact: true }).press("Enter");
  await openRoutes();
  await panel.getByRole("button", { name: "Add a route" }).press("Enter");
  await expect(panel.getByLabel("Route 4 leaves at")).toHaveValue("06:20");
  await panel.getByRole("button", { name: "Remove route 4" }).press("Enter");
  await expect(panel.getByLabel("Route 4 leaves at")).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Add a route" })).toBeFocused();

  await panel.getByRole("button", { name: "Add a route" }).press("Enter");
  await panel.getByLabel("Route 4 leaves at").fill("06:45");
  await panel.getByLabel("Route of Hotel Farol de Papel").selectOption({ label: "Route 4, 6:45 AM" });
  await expect(panel.getByRole("button", { name: "Remove route 4" })).toHaveCount(0);
  await panel.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(page.getByText("Ovens and routes saved.")).toBeVisible();

  await page.goto("/en/production/delivery-notes");
  await page.getByRole("radio", { name: "6:45 AM" }).click({ force: true });
  await expect(page.getByRole("heading", { name: "Hotel Farol de Papel" })).toBeVisible();
  await page.goto("/en/production/oven?item=plant");
  await openRoutes();
  await expect(panel.getByLabel("Route 4 leaves at")).toHaveValue("06:45");
  await panel.getByLabel("Route of Hotel Farol de Papel").selectOption({ label: "Pickup at the bakery" });
  await panel.getByRole("button", { name: "Remove route 4" }).press("Enter");
  await panel.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await page.goto("/en/production/delivery-notes");
  await expect(page.getByRole("radio", { name: "4:30 AM" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "6:45 AM" })).toHaveCount(0);
});

test("the total of the nights opens the total of each bread", async ({ page }) => {
  await page.goto(NIGHTS);
  await page.getByRole("button", { name: "44,089 breads in 6 nights" }).press("Enter");
  const panel = page.getByRole("dialog", { name: "Breads of these nights" });
  await expect(panel.getByRole("listitem").filter({ hasText: "French roll" }).first()).toContainText("23,748");
});

test("why a plan changed is written under the night, and the plan is compared with the orders", async ({ page }) => {
  await page.goto(NIGHTS);
  const editor = await openEditor(page, "Thursday");
  await expect(editor.getByLabel("Why it changed (optional)")).toHaveCount(0);
  await type(editor.getByLabel("French roll for Friday", { exact: true }), "9000");
  await editor.getByLabel("Why it changed (optional)").fill("Town fair");
  await editor.getByRole("button", { name: "Save plan" }).press("Enter");
  await expect(row(page, "Thursday")).toContainText("Town fair");
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(row(page, "Thursday")).toContainText("from the average");
  await expect(row(page, "Thursday")).not.toContainText("Town fair");

  const again = await openEditor(page, "Thursday");
  await type(again.getByLabel("French roll for Friday", { exact: true }), "9000");
  await again.getByLabel("Why it changed (optional)").fill("Town fair");
  await again.getByRole("button", { name: "Save plan" }).press("Enter");
  await expect(row(page, "Thursday")).toContainText("Town fair");
  await page.goto("/en/orders");
  await expect(page.getByText(/^The plan was/)).toHaveCount(0);

  await closeTheNight(page);
  await page.clock.setFixedTime(NEXT_DAY);
  await page.goto("/en/orders");
  await expect(page.getByText(/^The plan was 12,370, the orders add up to [\d,]+\.$/)).toBeVisible();
  await page.goto(NIGHTS);
  await expect(page.getByText("Town fair")).toHaveCount(0);
});

test("the address of a customer is optional and goes under the name in the delivery note", async ({ page }) => {
  await page.goto("/en/orders");
  const editor = await openEditor(page, "Mercado Lua de Quintal");
  await editor.getByRole("button", { name: "Name and kind" }).press("Enter");
  const address = editor.getByLabel("Delivery address (optional)");
  await address.fill("Rua do Farol Velho, 8");
  await editor.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(page.getByText("Customer saved: Mercado Lua de Quintal.")).toBeVisible();
  await page.goto("/en/production/delivery-notes");
  await expect(page.getByText("Rua do Farol Velho, 8")).toBeVisible();

  await page.goto("/en/orders?item=lua");
  await editor.getByRole("button", { name: "Name and kind" }).press("Enter");
  await address.fill("");
  await editor.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await page.goto("/en/production/delivery-notes");
  await expect(page.getByRole("heading", { name: "Mercado Lua de Quintal" })).toBeVisible();
  await expect(page.getByText("Rua do Farol Velho, 8")).toHaveCount(0);
});

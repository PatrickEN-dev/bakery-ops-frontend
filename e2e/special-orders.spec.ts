import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { buyMissingChicken, openEditor, row, type } from "./steps";

const SPECIAL_ORDERS = "/en/orders/special-orders";
const answerOf = (page: Page) => page.getByRole("main").getByRole("heading", { level: 2 }).first();
const screenLink = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

test("an order for next week says when its buying starts, and creating it can be undone", async ({ page }) => {
  await page.goto(SPECIAL_ORDERS);
  await expect(page.getByText("3 special orders, the first for Thursday.")).toBeVisible();
  await page.getByRole("button", { name: "New special order" }).press("Enter");
  const editor = page.getByRole("dialog", { name: "New special order" });
  await editor.getByLabel("Customer", { exact: true }).fill("Vento Sul Club");
  await editor.getByLabel("Delivery", { exact: true }).fill("2026-08-24");
  await expect(editor.getByText("Made on Saturday night, August 22.")).toBeVisible();
  await editor.getByRole("button", { name: "Add a product" }).press("Enter");
  await editor.getByRole("button", { name: "Brigadeiro" }).press("Enter");
  const units = editor.getByLabel("Units of Brigadeiro", { exact: true });
  await expect(units).toBeFocused();
  await type(units, "300");
  await expect(editor.getByText("R$390.00")).toBeVisible();
  await expect(editor.getByText("Buying starts on August 17")).toBeVisible();
  await editor.getByRole("button", { name: "Save special order" }).press("Enter");

  await expect(page.getByText("Special order saved: Vento Sul Club.")).toBeVisible();
  await expect(row(page, "Vento Sul Club")).toContainText("Monday, August 24");
  await expect(row(page, "Vento Sul Club")).toContainText("Buying starts on August 17");
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(row(page, "Vento Sul Club")).toHaveCount(0);
  await expect(page.getByText("Change undone.")).toBeVisible();
});

test("the missing ingredient of an order is bought, arrives and is there", async ({ page }) => {
  await page.goto(SPECIAL_ORDERS);
  await expect(answerOf(page)).toHaveText("Not enough chicken breast for Saturday");
  await expect(row(page, "Marta Luneta")).toContainText("Not enough chicken breast");
  await screenLink(page, "Inventory").click();
  await buyMissingChicken(page);
  await screenLink(page, "Orders").click();
  await screenLink(page, "Special orders").click();
  await expect(answerOf(page)).toHaveText("Nothing is missing for the special orders until August 19");
  await expect(row(page, "Marta Luneta")).toContainText("Chicken breast arrives on Thursday");
  await expect(row(page, "Buffet Lanterna de Vidro")).toContainText("Buying starts on August 15");

  await screenLink(page, "Inventory").click();
  await page.getByRole("button", { name: /^Receive .* of chicken breast$/i }).click();
  await page.getByRole("button", { name: "Confirm arrival" }).click();
  await expect(page.getByText("Received: 1 box of chicken breast.")).toBeVisible();
  await page.goto(SPECIAL_ORDERS);
  await expect(row(page, "Marta Luneta")).toContainText("Everything is here");
});

test("an order that grows says what else to buy before it is saved", async ({ page }) => {
  await page.goto(SPECIAL_ORDERS);
  const editor = await openEditor(page, "Marta Luneta");
  await expect(
    editor.getByText("Not enough chicken breast: 1 box of 20 kg. Buy by Thursday, August 13."),
  ).toBeVisible();
  await type(editor.getByLabel("Units of Chicken coxinha", { exact: true }), "1500");
  await expect(editor.getByText("was 1,000")).toBeVisible();
  await expect(editor.getByText(/^Not enough chicken breast: 2 boxes of 20\skg\./)).toBeVisible();
});

test("a canceled order gives its ingredients back, and comes back", async ({ page }) => {
  await page.goto(SPECIAL_ORDERS);
  const editor = await openEditor(page, "Marta Luneta");
  await editor.getByRole("button", { name: "Cancel special order" }).press("Enter");
  await expect(page.getByText("Special order canceled: Marta Luneta.")).toBeVisible();
  await expect(answerOf(page)).toHaveText("Nothing is missing for the special orders until August 19");
  await expect(answerOf(page)).toBeFocused();
  await expect(row(page, "Marta Luneta")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(row(page, "Marta Luneta")).toBeVisible();
  await expect(answerOf(page)).toHaveText("Not enough chicken breast for Saturday");
});

test("a new order can be opened by its address and says everything that is missing", async ({ page }) => {
  await page.goto(`${SPECIAL_ORDERS}?item=new`);
  const editor = page.getByRole("dialog", { name: "New special order" });
  const save = editor.getByRole("button", { name: "Save special order" });
  await save.press("Enter");
  const customer = editor.getByLabel("Customer", { exact: true });
  await expect(customer).toBeFocused();
  await expect(editor.getByText("Type the customer's name.")).toBeVisible();
  await expect(editor.getByText("Choose a day from August 13 on.")).toBeVisible();
  await expect(editor.getByText("Add at least one product.")).toBeVisible();
  await customer.fill("Vento Sul Club");
  await editor.getByLabel("Delivery", { exact: true }).fill("2026-08-20");
  await save.press("Enter");
  await expect(editor.getByRole("button", { name: "Add a product" })).toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog", { name: "Save the changes?" }).getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("3 special orders, the first for Thursday.")).toBeVisible();
});

test("an order for the next day passes through the steps of the night", async ({ page }) => {
  await page.goto("/en/orders");
  await expect(row(page, "Escola Pé de Amora")).toContainText("special order");
  const line = await openEditor(page, "Escola Pé de Amora");
  await type(line.getByLabel("Escola Pé de Amora, Mozzarella pizza", { exact: true }), "35");
  await line.getByRole("button", { name: "Save orders" }).click();
  await expect(page.getByText("Orders saved: Escola Pé de Amora.")).toBeVisible();
  await screenLink(page, "Special orders").click();
  await expect(row(page, "Escola Pé de Amora")).toContainText("Mozzarella pizza (35)");

  await screenLink(page, "Production").click();
  await expect(page.getByLabel("Mozzarella picked, in kilograms")).toHaveValue("7.00");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByLabel("Mozzarella pizza made", { exact: true })).toHaveValue("35");

  await page.goto(SPECIAL_ORDERS);
  const school = page.getByRole("button", { name: /^See Escola Pé de Amora/ });
  await expect(school).toContainText("In production");
  await school.click();
  const detail = page.getByRole("dialog", { name: "Escola Pé de Amora" });
  await expect(detail.getByText("This special order is in production and can no longer change.")).toBeVisible();
  await page.keyboard.press("Escape");

  await screenLink(page, "Production").click();
  await page.getByRole("button", { name: "Confirm production" }).click();
  await page.getByRole("button", { name: "Confirm and close the night" }).click();
  await expect(page.getByRole("heading", { name: "Night closed, no rack was written down" })).toBeFocused();
  await page.goto(SPECIAL_ORDERS);
  await expect(school).toContainText("Shipped");
  await expect(row(page, "Marta Luneta")).toBeVisible();
});

test("an order emptied in the orders of the night leaves the list", async ({ page }) => {
  await page.goto("/en/orders");
  const line = await openEditor(page, "Escola Pé de Amora");
  await line.getByRole("button", { name: "Remove Mozzarella pizza" }).click();
  await line.getByRole("button", { name: "Save orders" }).click();
  await expect(page.getByText("Orders saved: Escola Pé de Amora.")).toBeVisible();
  await screenLink(page, "Special orders").click();
  await expect(page.getByText("2 special orders, the first for Saturday.")).toBeVisible();
  await expect(row(page, "Escola Pé de Amora")).toHaveCount(0);
});

test("an order that another window changed is not erased", async ({ page, context }) => {
  await page.goto(SPECIAL_ORDERS);
  const editor = await openEditor(page, "Marta Luneta");
  await type(editor.getByLabel("Units of Chicken coxinha", { exact: true }), "800");
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date("2026-08-12T12:00:00-03:00"));
  await other.goto(SPECIAL_ORDERS);
  const otherEditor = await openEditor(other, "Marta Luneta");
  await type(otherEditor.getByLabel("Units of Chicken coxinha", { exact: true }), "1200");
  await otherEditor.getByRole("button", { name: "Save special order" }).click();
  await expect(other.getByText("Special order saved: Marta Luneta.")).toBeVisible();

  const save = editor.getByRole("button", { name: "Save special order" });
  await save.click();
  await expect(editor.getByText(/^Something changed in the meantime/)).toBeVisible();
  await expect(row(other, "Marta Luneta")).toContainText("Chicken coxinha (1,200)");
  await save.click();
  await expect(page.getByText("Special order saved: Marta Luneta.")).toBeVisible();
  await expect(row(other, "Marta Luneta")).toContainText("Chicken coxinha (800)");
});

import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  cancelPurchase,
  isPhone,
  openArrival,
  openEditor,
  openMenuOnPhone,
  openOrdersByProduct,
  row,
  showOrdersByProduct,
  type,
} from "./steps";

const question = (page: Page) => page.getByRole("dialog", { name: "Save the changes?" });
const screenLink = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

async function openAnotherWindow(page: Page, path: string): Promise<Page> {
  const other = await page.context().newPage();
  await other.clock.setFixedTime(new Date("2026-08-12T12:00:00-03:00"));
  await other.goto(path);
  return other;
}

async function bakeAndCheckWhatShips(page: Page) {
  await page.goto("/en/production");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await page.getByRole("button", { name: "Confirm production" }).click();
  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeFocused();
}

for (const [path, first, second] of [
  ["/en/orders", "Supermercado Arco do Vale", "Mercado Lua de Quintal"],
  ["/en/orders/special-orders", "Marta Luneta", "Escola Pé de Amora"],
  ["/en/production/next-nights", "Saturday", "Monday"],
  ["/en/inventory", "Wheat flour", "Brioche premix"],
  ["/en/products", "French roll", "Ciabatta"],
] as const) {
  test(`another row of ${path} opens in place of the first one`, async ({ page }) => {
    test.skip(isPhone(page), "the panel covers the list on phones");
    await page.goto(path);
    await openEditor(page, first);
    await row(page, second).click();
    await expect(page.getByRole("dialog", { name: second })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(row(page, second)).toBeFocused();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  });
}

test("the site still works when a browser extension replaces the functions that change the address", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const { pushState, replaceState } = history;
    addEventListener("load", () => {
      history.pushState = (...entry) => pushState.apply(history, entry);
      history.replaceState = (...entry) => replaceState.apply(history, entry);
    });
  });
  await page.goto("/en/orders");
  await page.getByRole("button", { name: "New customer" }).click();
  await expect(page.getByRole("dialog", { name: "New customer" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openEditor(page, "Mercado Lua de Quintal");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await showOrdersByProduct(page);
  await page.goto("/en/results");
  await page.getByRole("tab", { name: "Losses" }).click();
  await expect(page.getByRole("tab", { name: "Losses" })).toHaveAttribute("aria-selected", "true");
});

test("another row asks about the numbers that were not saved", async ({ page }) => {
  test.skip(isPhone(page), "the panel covers the list on phones");
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "French roll");
  const order = editor.getByLabel("Arco do Vale, French roll", { exact: true });
  await type(order, "1000");
  await row(page, "Hot dog bun").click();
  await question(page).getByRole("button", { name: "Keep editing" }).press("Enter");
  await expect(order).toHaveValue("1,000");
  await row(page, "Hot dog bun").click();
  await question(page).getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("dialog", { name: "Hot dog bun" })).toBeVisible();
  await expect(row(page, "French roll")).toContainText("3,900");
});

test("changing the list of orders keeps the focus and asks about the numbers that were not saved", async ({ page }) => {
  test.skip(isPhone(page), "the panel covers the list on phones");
  const customer = "Supermercado Arco do Vale";
  const byCustomer = page.getByRole("radio", { name: "By customer" });
  const byProduct = page.getByRole("radio", { name: "By product" });
  await page.goto("/en/orders");
  await openEditor(page, customer);
  await byCustomer.focus();
  await page.keyboard.press("ArrowRight");
  await expect(byProduct).toBeChecked();
  await expect(byProduct).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(byCustomer).toBeChecked();

  const editor = await openEditor(page, customer);
  await type(editor.getByLabel("Arco do Vale, French roll", { exact: true }), "1000");
  await byProduct.click({ force: true });
  await question(page).getByRole("button", { name: "Keep editing" }).click();
  await expect(byCustomer).toBeChecked();
  await expect(editor).toBeVisible();
  await byProduct.click({ force: true });
  await question(page).getByRole("button", { name: "Discard" }).click();
  await expect(byProduct).toBeChecked();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a refused number also asks before it is left", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "French roll");
  const order = editor.getByLabel("Arco do Vale, French roll", { exact: true });
  await type(order, "3.500");
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await question(page).getByRole("button", { name: "Save orders" }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(order).toBeFocused();
  await expect(order).toHaveAttribute("aria-invalid", "true");
  await order.press("Escape");
  await expect(order).toHaveValue("2,050");
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  await expect(question(page)).toHaveCount(0);
});

test("a refused number of a purchase also asks before it is left", async ({ page }) => {
  await page.goto("/en/inventory");
  await page.getByRole("button", { name: /^Change the purchase/ }).press("Enter");
  const editor = page.getByRole("dialog", { name: /^Buy by/ });
  await type(editor.getByRole("textbox"), "12a");
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await expect(question(page)).toBeVisible();
});

test("a day is not closed while the panel shows a refused number", async ({ page }) => {
  test.skip(isPhone(page), "the panel covers the buttons on phones");
  await bakeAndCheckWhatShips(page);
  const editor = await openEditor(page, "Arco do Vale");
  const dispatched = editor.getByLabel("French roll for Arco do Vale", { exact: true });
  await type(dispatched, "1.000");
  await page.getByRole("button", { name: "Confirm and close the night" }).click();
  await question(page).getByRole("button", { name: "Use these numbers" }).click();
  await expect(dispatched).toBeFocused();
  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeVisible();
});

test("a refused count is neither recorded nor dropped in silence", async ({ page }) => {
  await openOrdersByProduct(page);
  await expect(row(page, "French roll")).toBeVisible();
  await screenLink(page, "Production").click();
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  const made = page.getByLabel("French roll made", { exact: true });
  await made.focus();
  await made.pressSequentially("3.500");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
  await screenLink(page, "Production").click();
  await expect(made).toHaveAttribute("aria-invalid", "true");
  for (const name of ["Confirm production", "Fix"]) {
    await page.getByRole("button", { name }).click();
    await expect(made).toBeFocused();
    await expect(made).toHaveValue("3.500");
  }
});

test("a panel that is left open does not come back with the next step", async ({ page }) => {
  test.skip(isPhone(page), "the panel covers the buttons on phones");
  await bakeAndCheckWhatShips(page);
  const fix = page.getByRole("button", { name: "Fix" });
  await expect(fix).toBeVisible();
  await openEditor(page, "Arco do Vale");
  await page.getByRole("button", { name: "Confirm and close the night" }).click();
  await expect(page.getByRole("heading", { name: "Night closed" })).toBeFocused();
  await expect(page).toHaveURL(/production$/);
  await fix.click();
  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the back button returns to an open panel that Escape closes", async ({ page }) => {
  test.skip(isPhone(page), "the panel covers the menu on phones");
  await page.goto("/en/inventory");
  const editor = await openEditor(page, "Wheat flour");
  await screenLink(page, "Orders").click();
  await expect(page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(editor).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  await expect(row(page, "Wheat flour")).toBeFocused();
});

test("the focus goes back to the number after the question", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "French roll");
  const order = editor.getByLabel("Arco do Vale, French roll", { exact: true });
  await type(order, "1000");
  await page.keyboard.press("Escape");
  await question(page).getByRole("button", { name: "Keep editing" }).press("Enter");
  await expect(order).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question(page)).toBeVisible();
});

test("a day is not closed while a changed number waits in the panel", async ({ page }) => {
  test.skip(isPhone(page), "the panel covers the buttons on phones");
  await bakeAndCheckWhatShips(page);
  const editor = await openEditor(page, "Arco do Vale");
  await type(editor.getByLabel("French roll for Arco do Vale", { exact: true }), "1000");
  await page.getByRole("button", { name: "Confirm and close the night" }).click();
  await question(page).getByRole("button", { name: "Use these numbers" }).click();
  await expect(row(page, "Arco do Vale")).toContainText("1 change");
  await page.getByRole("button", { name: "Confirm and close the night" }).click();
  await expect(page.getByRole("dialog").getByText("1,000")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Confirm and close the night" }).click();
  await expect(page.getByRole("heading", { name: /^\d[\d,]* breads fewer than ordered$/ })).toBeFocused();
  await screenLink(page, "Orders").click();
  await expect(page.getByText("The next one is Thursday, August 13.")).toBeVisible();
});

test("leaving with the back button twice does not lock the menu", async ({ page }) => {
  await openOrdersByProduct(page);
  await expect(row(page, "French roll")).toBeVisible();
  await screenLink(page, "Production").click();
  await screenLink(page, "Next nights").click();
  const editor = await openEditor(page, "Saturday");
  await type(editor.getByLabel("White loaf for Sunday", { exact: true }), "200");
  await page.goBack();
  await expect(question(page)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Pick the ingredients" })).toBeVisible();
  await expect(question(page)).toHaveCount(0);
  await screenLink(page, "Inventory").click();
  await expect(page.getByRole("heading", { name: "Buy chicken breast" })).toBeVisible();
});

test("an editor that another window closes does not lock the menu", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel("Arco do Vale, French roll", { exact: true }), "1000");
  const other = await openAnotherWindow(page, "/en/production");
  await other.getByRole("button", { name: "Confirm picking" }).click();
  await expect(editor.getByRole("button", { name: "Save orders" })).toHaveCount(0);
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await screenLink(page, "Inventory").click();
  await expect(page.getByRole("heading", { name: "Buy chicken breast" })).toBeVisible();
});

test("a save never erases what another window saved in the meantime", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "French roll");
  const order = editor.getByLabel("Arco do Vale, French roll", { exact: true });
  await type(order, "2550");
  const other = await openAnotherWindow(page, "/en/orders");
  await showOrdersByProduct(other);
  const otherEditor = await openEditor(other, "French roll");
  await type(otherEditor.getByLabel("Arco do Vale, French roll", { exact: true }), "3000");
  await otherEditor.getByRole("button", { name: "Save orders" }).click();
  await expect(other.getByText("Orders saved: French roll.")).toBeVisible();

  await editor.getByRole("button", { name: "Save orders" }).click();
  await expect(editor.getByText(/^Something changed in the meantime/)).toBeVisible();
  await expect(row(other, "French roll")).toContainText("4,850");
  await expect(order).toHaveValue("2,550");

  const anotherEditor = await openEditor(other, "French roll");
  await type(anotherEditor.getByLabel("Arco do Vale, French roll", { exact: true }), "4000");
  await anotherEditor.getByRole("button", { name: "Save orders" }).click();
  await expect(row(other, "French roll")).toContainText("5,850");
  await expect(page.getByText("5,850")).toHaveCount(1);
  await editor.getByRole("button", { name: "Save orders" }).click();
  await expect(editor.getByText(/^Something changed in the meantime/)).toBeVisible();
  await expect(row(other, "French roll")).toContainText("5,850");

  await editor.getByRole("button", { name: "Save orders" }).click();
  await expect(page.getByText("Orders saved: French roll.")).toBeVisible();
  await expect(row(other, "French roll")).toContainText("4,400");
});

test("a refused number keeps its delivery day open", async ({ page }) => {
  await page.goto("/en/production/next-nights");
  const editor = await openEditor(page, "Saturday");
  const rolls = editor.getByLabel("French roll for Sunday", { exact: true });
  const average = await rolls.inputValue();
  await rolls.fill("3.500");
  await editor.getByText("For Monday").click();
  await expect(rolls).toBeFocused();
  await expect(rolls).toHaveAttribute("aria-invalid", "true");
  await rolls.press("Escape");
  await expect(rolls).toHaveValue(average);
  await editor.getByText("For Monday").click();
  await expect(editor.getByLabel("French roll for Monday", { exact: true })).toBeVisible();
});

test("counted numbers wait for the person on every screen and in both languages", async ({ page }) => {
  await page.goto("/en/production");
  await type(page.getByLabel("Wheat flour picked, in kilograms"), "190");
  for (const name of ["Orders", "Inventory", "Home"]) {
    await screenLink(page, name).click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  }
  await screenLink(page, "Production").click();
  await expect(page.getByLabel("Wheat flour picked, in kilograms")).toHaveValue("190.00");
  await openMenuOnPhone(page);
  await screenLink(page, "Português").click();
  await expect(page.getByLabel("Quantidade separada, Farinha de trigo, em quilos")).toHaveValue("190,00");

  const reloadQuestion = page.waitForEvent("dialog");
  const reload = page.reload().catch(() => null);
  const dialog = await reloadQuestion;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.accept();
  await reload;
  await expect(page.getByLabel("Quantidade separada, Farinha de trigo, em quilos")).toHaveValue("246,33");
});

test("the initial data comes back without a second question", async ({ page }) => {
  await page.goto("/en/production");
  await type(page.getByLabel("Wheat flour picked, in kilograms"), "190");
  await openMenuOnPhone(page);
  await page.getByRole("button", { name: "Demo data" }).click();
  await page.getByRole("button", { name: "Restore initial data" }).click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.getByLabel("Wheat flour picked, in kilograms")).toHaveValue("246.33");
});

test("what was made is not mistaken for what was ordered", async ({ page }) => {
  await page.goto("/en/production");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  await type(page.getByLabel("French roll made", { exact: true }), "3000");
  await page.getByRole("button", { name: "Confirm production" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirm production" }).click();
  await screenLink(page, "Home").click();
  await expect(page.getByRole("heading", { name: "6,072 breads and 40 pizzas ready" })).toBeVisible();
  await expect(page.getByText("900 breads are missing for the orders.")).toBeVisible();
  await screenLink(page, "Orders").click();
  await expect(page.getByRole("heading", { name: "9 customers ordered 6,972 breads and 40 pizzas" })).toBeVisible();
});

test("the dates of the nights stay apart beside an open night", async ({ page }) => {
  test.skip(isPhone(page), "the panel covers the nights on phones");
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/pt-BR/production/next-nights?item=2026-08-15");
  await expect(page.getByRole("dialog")).toBeVisible();
  const dates = page.getByRole("list", { name: "Pães para assar em cada noite" }).getByText(/^\d+ de ago\.$/);
  await expect(dates).toHaveCount(6);
  expect(await dates.evaluateAll((all) => all.filter((date) => date.scrollWidth > date.clientWidth).length)).toBe(0);
});

test("a holiday is named by the day it falls on", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-09-04T12:00:00-03:00"));
  await page.goto("/en/production/next-nights");
  await expect(row(page, "Saturday")).toContainText("Holiday on Monday");
  await expect(row(page, "Monday")).not.toContainText("Holiday");
});

test("actions that remove their own button lead to the answer of the screen", async ({ page }) => {
  await page.goto("/en/inventory");
  const answer = page.getByRole("main").getByRole("heading", { level: 2 }).first();
  await cancelPurchase(page, "fresh yeast");
  await expect(answer).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  const arrival = await openArrival(page, "fresh yeast");
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await expect(page.getByText("Received: 2 boxes of fresh yeast.")).toBeVisible();
  await expect(answer).toBeFocused();
});

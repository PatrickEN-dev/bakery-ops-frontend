import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { confirmStep, isPhone, openMenuOnPhone, row, type } from "./steps";

const answerOf = (page: Page) => page.getByRole("main").getByRole("heading", { level: 2 }).first();

const chooseFile = (page: Page, lines: string[]) =>
  page.locator("input[type=file]").setInputFiles({
    name: "bakery.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(lines.join("\n")),
  });

async function goTo(page: Page, screen: string) {
  const link = page.getByRole("link", { name: screen, exact: true });
  if (!(await link.isVisible())) await openMenuOnPhone(page);
  await link.click();
}

test("a double click opens the row that was clicked", async ({ page }) => {
  await page.goto("/en/orders");
  await row(page, "Mercado Lua de Quintal").dblclick({ position: { x: 60, y: 12 } });
  await expect(page.getByRole("dialog").getByRole("heading", { level: 2 })).toHaveText("Mercado Lua de Quintal");
});

test("a double click on a row does not reach the choice above the list", async ({ page }) => {
  await page.goto("/en/orders?by=product");
  await row(page, "Mini French roll").dblclick({ position: { x: 60, y: 6 } });
  await expect(page.getByRole("dialog").getByRole("heading", { level: 2 })).toHaveText("Mini French roll");
  await expect(page).toHaveURL(/by=product/);
});

test("an address without a language keeps its screen when the language changes", async ({ page }) => {
  await page.goto("/orders/special-orders");
  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/\/pt-BR\/orders\/special-orders$/);
});

test("a long name without spaces breaks inside its card and its panel", async ({ page }) => {
  const name = "W".repeat(40);
  await page.goto("/en/products?item=french-roll");
  const editor = page.getByRole("dialog");
  await editor.getByRole("button", { name: "Name and kind" }).click();
  await editor.getByLabel("Name", { exact: true }).fill(name);
  await editor.getByRole("button", { name: "Save recipe" }).click();
  await expect(row(page, name)).toBeVisible();
  const isWiderThanTheScreen = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(await isWiderThanTheScreen()).toBe(false);
  await row(page, name).click();
  await expect(editor.getByRole("heading", { level: 2 })).toHaveText(name);
  expect(await isWiderThanTheScreen()).toBe(false);
  for (const address of ["/orders?by=product", "/production/delivery-notes", "/results?topic=sales&days=28"]) {
    await page.goto(`/en${address}`);
    await expect(page.getByText(name).first()).toBeVisible();
    expect(await isWiderThanTheScreen()).toBe(false);
  }
});

test("a product that nobody ordered keeps its own unit after the picking", async ({ page }) => {
  await page.goto("/en/production");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  await page.goto("/en/orders?by=product&item=brigadeiro");
  await expect(page.getByRole("dialog")).toContainText("0 sweets");
  await expect(page.getByRole("dialog")).not.toContainText("was");
});

test("the button above the losses opens the day that was read last", async ({ page }) => {
  test.skip(isPhone(page), "a phone has no pointer to move away");
  await page.goto("/en/results?topic=losses&days=28");
  const plot = page.getByRole("slider", { name: "Day" }).first();
  const box = await plot.locator("..").boundingBox();
  if (!box) throw new Error("The chart is not on the screen");
  await page.mouse.move(box.x + 4, box.y + box.height / 2);
  await page.mouse.click(box.x + 4, box.y + box.height / 2);
  await page.mouse.move(box.x + (box.width * 25.5) / 28, box.y + box.height / 2, { steps: 5 });
  await expect(plot).toHaveAttribute("aria-valuetext", /^Sunday, August 9/);
  await page.getByRole("button", { name: "See the products of this day" }).click();
  await expect(page.getByRole("dialog")).toContainText("August 9");
});

test("an import cannot be undone while the picking is confirmed, and can again after it is corrected", async ({
  page,
}) => {
  await page.goto("/en/spreadsheets");
  await chooseFile(page, ["Cliente;Produto;Entrega;Quantidade", "Arco do Vale;Ciabatta;13/08/2026;10"]);
  await page.getByRole("button", { name: "Apply 1 change" }).click();
  const undo = page.getByRole("button", { name: "Undo the import" });
  await expect(undo).toBeVisible();

  await goTo(page, "Production");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  await goTo(page, "Import and export");
  await expect(page.getByText(/^The picking was confirmed/)).toBeVisible();
  await expect(undo).toHaveCount(0);

  await goTo(page, "Production");
  await page.getByRole("button", { name: "Fix" }).click();
  await expect(page.getByRole("button", { name: "Confirm picking" })).toBeVisible();
  await goTo(page, "Import and export");
  await undo.click();
  await expect(answerOf(page)).toHaveText("1 value restored");
});

test("the link to the downloads leaves a review that was still open", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  await chooseFile(page, ["Produto;Preço de venda", "Pão francês;0,60"]);
  await expect(answerOf(page)).toHaveText("1 change to check");
  await goTo(page, "Results");
  await page.getByRole("link", { name: "Download the data as a spreadsheet" }).click();
  await expect(page.getByRole("heading", { name: "Download the data" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Download everything" })).toBeVisible();
});

test("values that were refused are named in the title and written as in the file", async ({ page }) => {
  await page.goto("/pt-BR/spreadsheets");
  await chooseFile(page, [
    "Cliente;Produto;Entrega;Quantidade",
    "Arco do Vale;Pão francês;13/08/2026;2.050",
    "Arco do Vale;Pão doce;13/08/2026;10,5",
  ]);
  await expect(answerOf(page)).toHaveText("1 valor não pôde ser usado");
  await expect(page.getByText(/linha 3: 10,5$/)).toBeVisible();
});

test("a recipe that makes one unit is described in the singular", async ({ page }) => {
  await page.goto("/en/products?item=brigadeiro");
  const editor = page.getByRole("dialog");
  await type(editor.getByLabel("Makes, units", { exact: true }), "1");
  await editor.getByRole("button", { name: "Save recipe" }).click();
  const question = page.getByRole("dialog", { name: "Is this difference right?" });
  await expect(question).toContainText("was 100 units");
  await question.getByRole("button", { name: "Yes, it is right" }).click();
  await row(page, "Brigadeiro").click();
  await expect(editor).toContainText("One batch makes 1 unit of");
});

test("a night with two deliveries has one delivery note for each day", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-08-15T12:00:00-03:00"));
  await page.goto("/en/production/delivery-notes?route=route-1");
  const market = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Mercado Lua de Quintal" }) });
  const unitsOfTheDay = async (day: string) => {
    await page.getByRole("radio", { name: day }).click({ force: true });
    await expect(page.getByText(`Saturday night, August 15. Delivery on ${day}.`)).toBeVisible();
    const cell = market
      .getByRole("row", { name: /^French roll/ })
      .getByRole("cell")
      .first();
    return Number((await cell.innerText()).replace(",", ""));
  };
  const units = (await unitsOfTheDay("Monday")) + (await unitsOfTheDay("Sunday"));
  await page.getByRole("radio", { name: "Monday" }).click({ force: true });
  await page.reload();
  await expect(page.getByRole("radio", { name: "Monday" })).toBeChecked();

  await page.goto("/en/orders");
  await row(page, "Mercado Lua de Quintal").click();
  const ordered = page.getByRole("dialog").getByRole("textbox", { name: /, French roll$/ });
  await expect(ordered).toHaveValue(units.toLocaleString("en"));
});

test("the Monday delivery of a Saturday night leaves on Monday, with its own driver", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-08-15T12:00:00-03:00"));
  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await confirmStep(page, "Confirm production");
  const route = page.getByRole("region", { name: "4:30 AM route" });
  await expect(route.getByText("Sunday", { exact: true })).toBeVisible();
  await expect(route.getByText("Monday", { exact: true })).toHaveCount(0);
  await expect(route.getByRole("button", { name: "It left" })).toHaveCount(1);
  await confirmStep(page, "Confirm and close the night");
  await expect(page.getByRole("heading", { name: /^Night closed/ })).toBeFocused();

  await page.clock.setFixedTime(new Date("2026-08-17T04:35:00-03:00"));
  await page.goto("/en/production");
  const departures = page.getByRole("region", { name: "Departure of the routes" });
  await expect(departures.getByText("Monday", { exact: true })).toHaveCount(3);
  await departures.getByRole("button", { name: "It left" }).first().click();
  await departures.getByRole("button", { name: "Driver" }).click();
  const panel = page.getByRole("dialog", { name: "4:30 AM route, Monday" });
  await panel.getByLabel("Driver").fill("Bento");
  await panel.getByRole("button", { name: "Save departure" }).click();
  await expect(departures).toContainText("left at 4:35 AM, with Bento");

  await page.emulateMedia({ media: "print" });
  await page.goto("/en/production/delivery-notes?night=2026-08-15&route=route-1&day=2026-08-17");
  await expect(page.getByText(/^Driver\s*Bento$/).first()).toBeVisible();
  await page.goto("/en/production/delivery-notes?night=2026-08-15&route=route-1&day=2026-08-16");
  await expect(page.getByText(/^Driver$/).first()).toBeVisible();
  await expect(page.getByText(/Bento/)).toHaveCount(0);
});

test("a new customer is placed on a route, and the screen follows its card", async ({ page }) => {
  await page.goto("/en/orders?item=new");
  const creation = page.getByRole("dialog");
  await creation.getByLabel("Name", { exact: true }).fill("Padoca Estrela");
  await creation.getByRole("button", { name: /^(Create|Add|Save)/ }).click();
  await page.getByRole("link", { name: "Choose the route" }).click();
  const choice = page.getByLabel("Route of Padoca Estrela");
  await expect(choice).toBeFocused();
  await expect(choice).toBeInViewport();
  await choice.selectOption({ index: 0 });
  await expect(page.getByText("Padoca Estrela is now stop 4 of route 1.")).toBeAttached();
  await expect(choice).toBeInViewport();
});

test("the closing time is compared with the first dough of the night", async ({ page }) => {
  await page.goto("/en/orders?item=closing-time");
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("status")).toHaveText("The first dough of this night starts at 1:00 PM.");
  await panel.getByLabel("Orders until").fill("15:00");
  await expect(panel.getByRole("status")).toHaveText(
    "The first dough of this night starts at 1:00 PM, before this time.",
  );
});

test("a deleted bread leaves the plan of a night that is already open", async ({ page }) => {
  await page.goto("/en/products?item=new");
  const editor = page.getByRole("dialog");
  await editor.getByLabel("Name", { exact: true }).fill("Rye bread");
  await type(editor.getByLabel("Sale price, R$ per unit", { exact: true }), "1.20");
  await editor.getByRole("button", { name: "Add an ingredient" }).click();
  await editor.getByRole("button", { name: "Wheat flour", exact: true }).click();
  await type(editor.getByRole("textbox", { name: /wheat flour/i }), "10");
  await type(editor.getByLabel("Makes, units", { exact: true }), "200");
  await type(editor.getByLabel("Weight of 1 finished unit, g", { exact: true }), "50");
  await editor.getByRole("button", { name: "Create product" }).click();
  await expect(page.getByText("Product created: Rye bread.")).toBeVisible();
  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await confirmStep(page, "Confirm production");
  await confirmStep(page, "Confirm and close the night");
  await expect(page.getByRole("heading", { name: /^Night closed/ })).toBeFocused();

  await page.clock.setFixedTime(new Date("2026-08-13T13:30:00-03:00"));
  await page.goto("/en/orders");
  await expect(answerOf(page)).toContainText("customers");
  await page.goto("/en/products");
  await row(page, "Rye bread").click();
  await editor.getByRole("button", { name: "Delete product" }).click();
  await expect(page.getByText("Product deleted: Rye bread.")).toBeVisible();
  await page.goto("/en/orders");
  await expect(answerOf(page)).toContainText("customers");
});

test("nobody is asked what was left on a day that has not come", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-08-15T12:00:00-03:00"));
  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await confirmStep(page, "Confirm production");
  await confirmStep(page, "Confirm and close the night");
  await expect(page.getByRole("heading", { name: /^Night closed/ })).toBeFocused();
  await page.clock.setFixedTime(new Date("2026-08-16T13:00:00-03:00"));
  await page.goto("/en/orders/leftovers");
  await expect(answerOf(page)).toHaveText("Nobody has said yet what was left on Sunday");
  await page.clock.setFixedTime(new Date("2026-08-17T13:00:00-03:00"));
  await page.goto("/en/orders/leftovers");
  await expect(answerOf(page)).toHaveText("Nobody has said yet what was left on Monday");
});

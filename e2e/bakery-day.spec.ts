import { expect, test } from "./fixtures";
import {
  answerCountQuestion,
  buyMissingChicken,
  cancelPurchase,
  changeOrder,
  confirmStep,
  countStock,
  openEditor,
  openMenuOnPhone,
  openOrdersByProduct,
  row,
  showOrdersByProduct,
  type,
} from "./steps";

test("one bakery day, from a changed order to the loss report, with the keyboard", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { name: "6,972 breads and 40 pizzas to bake" })).toBeVisible();
  await expect(page.getByText("Wednesday night, August 12. Delivery on Thursday.")).toBeVisible();
  await page.getByRole("link", { name: "Orders", exact: true }).press("Enter");
  await showOrdersByProduct(page);
  const orders = await openEditor(page, "French roll");
  await type(orders.getByLabel("Arco do Vale, French roll", { exact: true }), "2550");
  await expect(orders.getByText(/^There will not be enough wheat flour\./)).toBeVisible();
  await orders.getByRole("button", { name: "Save orders" }).press("Enter");
  await expect(row(page, "French roll")).toContainText("was 3,900");
  await expect(row(page, "French roll")).toBeFocused();

  await page.getByRole("link", { name: "Home", exact: true }).press("Enter");
  await page.getByRole("link", { name: /^Buy chicken breast and wheat flour/ }).press("Enter");
  const bought = page.getByRole("button", { name: "I bought it" });
  await bought.first().press("Enter");
  await expect(page.getByRole("heading", { name: "Buy wheat flour", level: 2 })).toBeFocused();
  await bought.press("Enter");
  await expect(page.getByRole("heading", { name: "Nothing to buy" })).toBeFocused();
  await page.getByRole("button", { name: /^Receive .* of wheat flour$/i }).press("Enter");
  await page.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await page.getByRole("button", { name: "Stock history" }).press("Enter");
  await expect(page.getByRole("dialog").getByText(/^Purchase received, Aug 12/)).toHaveCount(1);
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Production", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "Pick the ingredients" })).toBeVisible();
  await confirmStep(page, "Confirm picking");
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  await type(page.getByLabel("French roll made", { exact: true }), "4300");
  await confirmStep(page, "Confirm production");
  const question = page.getByRole("dialog", { name: "Is this difference right?" });
  await expect(question).toContainText("was 4,400");
  await question.getByRole("button", { name: "Confirm production" }).press("Enter");

  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeFocused();
  await confirmStep(page, "Confirm and close the night");
  const shortBread = page.getByRole("dialog", { name: "French roll" });
  await type(shortBread.getByLabel("French roll for Arco do Vale", { exact: true }), "2440");
  await shortBread.getByRole("button", { name: "Use these numbers" }).press("Enter");
  await expect(page.getByText("10 breads stay in the bakery and count as a loss.")).toBeVisible();
  await confirmStep(page, "Confirm and close the night");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm and close the night" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Night closed, with a loss of R$1.51" })).toBeFocused();
  const path = page.getByRole("list", { name: "Path of the night" }).getByRole("listitem");
  await expect(path.filter({ hasText: /^Made/ })).toContainText("100 breads fewer than ordered");
  await expect(path.filter({ hasText: /^Left in the bakery/ })).toContainText("10 breads");

  await page.getByRole("link", { name: "What customers do not sell appears in Results." }).press("Enter");
  await expect(page.getByRole("tab", { name: /^Losses/ })).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByText("On Wednesday night, August 12, products worth R$1.51 stayed in the bakery."),
  ).toBeVisible();

  await page.getByRole("link", { name: "Orders", exact: true }).press("Enter");
  await expect(page.getByText("The next one is Thursday, August 13.")).toBeVisible();
  await expect(row(page, "French roll")).toHaveCount(0);
  await page.getByRole("button", { name: /^See Supermercado Arco do Vale/ }).press("Enter");
  await expect(page.getByRole("dialog").getByText("ordered 2,550")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Home", exact: true }).press("Enter");
  await expect(
    page.getByRole("link", { name: /^Supermercado Arco do Vale did not get 110 breads of the order/ }),
  ).toBeVisible();

  await openMenuOnPhone(page);
  await page.getByRole("button", { name: "Demo data" }).press("Enter");
  await page.getByRole("button", { name: "Restore initial data" }).press("Enter");
  await page.getByRole("button", { name: "Restore", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "6,972 breads and 40 pizzas to bake" })).toBeVisible();
});

test("a double tap confirms one step, not the next one too", async ({ page }) => {
  await page.goto("/en/production");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  const next = page.getByRole("button", { name: "Confirm production" });
  await expect(next).toBeDisabled();
  await next.click({ force: true });
  await expect(next).toBeEnabled();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeVisible();
});

test("a confirmed step can be corrected and starts with the numbers it had", async ({ page }) => {
  await page.goto("/en/production");
  const salt = page.getByLabel("Salt picked, in kilograms");
  await type(salt, "4.5");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  await page.getByRole("button", { name: "Fix" }).click();
  await expect(page.getByRole("heading", { name: "Pick the ingredients" })).toBeFocused();
  await expect(salt).toHaveValue("4.50");
  await page.getByRole("button", { name: /^Go back to 4\.98, Salt/ }).click();
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeVisible();
});

test("flour weighed above the recipes is told when the night closes, and the night can be corrected", async ({
  page,
}) => {
  await page.goto("/en/production");
  const flour = page.getByLabel("Wheat flour picked, in kilograms");
  await type(flour, (Number(await flour.inputValue()) + 23.67).toFixed(2));
  await confirmStep(page, "Confirm picking");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm picking" }).press("Enter");
  await type(page.getByLabel("French roll made", { exact: true }), "3500");
  await confirmStep(page, "Confirm production");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm production" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeFocused();
  await confirmStep(page, "Confirm and close the night");
  const shortBread = page.getByRole("dialog", { name: "French roll" });
  await type(shortBread.getByLabel("French roll for Arco do Vale", { exact: true }), "1650");
  await shortBread.getByRole("button", { name: "Use these numbers" }).press("Enter");
  await confirmStep(page, "Confirm and close the night");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm and close the night" }).press("Enter");

  const extraFlour = "38 kg of wheat flour more than the recipe";
  await expect(page.getByRole("heading", { name: extraFlour })).toBeFocused();
  await expect(
    page.getByText(/^Worth R\$143, with the other extra ingredients\. Production gave \d\d\.\d%/),
  ).toBeVisible();
  const path = page.getByRole("list", { name: "Path of the night" }).getByRole("listitem");
  await expect(path).toHaveCount(5);
  await expect(path.nth(1)).toHaveText(/^Above the recipesR\$14338\skg of wheat flour0\.4\skg of fresh yeast$/);
  await expect(path.nth(3)).toHaveText("Nothing stayed in the bakery.");

  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("link", { name: new RegExp(`^${extraFlour} Worth R\\$143`) }).click();
  await expect(page.getByRole("heading", { name: extraFlour })).toBeVisible();
  await page.getByRole("button", { name: "Fix" }).click();
  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Confirm and close the night" })).toBeVisible();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "6,572 breads and 40 pizzas ready" })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(`^${extraFlour}`) })).toHaveCount(0);
});

test("a corrected picking keeps the bread that was already counted", async ({ page }) => {
  await page.goto("/en/production");
  const correct = page.getByRole("button", { name: "Fix" });
  const rolls = page.getByLabel("French roll made", { exact: true });
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  await type(rolls, "3860");
  await page.getByRole("button", { name: "Confirm production" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirm production" }).click();
  await expect(page.getByRole("heading", { name: "Check what ships" })).toBeFocused();
  await correct.click();
  await expect(rolls).toHaveValue("3,860");
  await correct.click();
  await expect(page.getByText(/^The ingredients are back in stock/)).toBeVisible();
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(rolls).toHaveValue("3,860");
  await expect(page.getByLabel("Hot dog bun made", { exact: true })).toHaveValue("600");
});

test("picking more than there is in stock leads to the ingredient", async ({ page }) => {
  await page.goto("/en/production");
  const salt = page.getByLabel("Salt picked, in kilograms");
  await type(salt, "900");
  await expect(page.getByText("There is not enough salt in stock.")).toBeVisible();
  await page.getByRole("button", { name: "Confirm picking" }).press("Enter");
  await expect(salt).toBeFocused();
  await expect(page.getByRole("heading", { name: "Pick the ingredients" })).toBeVisible();
});

test("what the night does not use waits behind a button and stays once it is typed", async ({ page }) => {
  await page.goto("/en/production");
  const milk = page.getByLabel("Condensed milk picked, in kilograms");
  await expect(page.getByLabel("Salt picked, in kilograms")).toBeVisible();
  await expect(milk).toHaveCount(0);
  await page.getByRole("button", { name: /^Show the other/ }).click();
  await type(milk, "0.5");
  await page.getByRole("button", { name: "See fewer" }).click();
  await expect(page.getByLabel("Chocolate powder picked, in kilograms")).toHaveCount(0);
  await expect(milk).toHaveValue("0.50");
  await page.getByRole("button", { name: "Go back to 0.00, Condensed milk" }).click();
  await expect(milk).toHaveValue("0.00");
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  await expect(page.getByLabel("Brigadeiro made", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /^Show the other/ }).click();
  await expect(page.getByLabel("Brigadeiro made", { exact: true })).toHaveValue("0");
});

test("a planned night keeps a typed number, goes back to the average and undoes a save", async ({ page }) => {
  await page.goto("/en/orders");
  await expect(page.getByText(/^Only Wednesday night\. You can change them until/)).toBeVisible();
  await page.getByRole("link", { name: "Plan other nights" }).click();
  const loaf = page.getByLabel("White loaf for Sunday", { exact: true });
  let editor = await openEditor(page, "Saturday");
  const average = await loaf.inputValue();
  await expect(editor.getByText(`sold ${average} on average`, { exact: true })).toBeVisible();
  await type(loaf, "200");
  await editor.getByRole("button", { name: "Save plan" }).click();
  await expect(row(page, "Saturday")).toContainText("changed by you");
  await page.reload();
  editor = await openEditor(page, "Saturday");
  await expect(loaf).toHaveValue("200");
  await editor.getByRole("button", { name: /^Go back to the average of White loaf/ }).click();
  await expect(loaf).toHaveValue(average);
  await editor.getByRole("button", { name: "Save plan" }).click();
  await expect(row(page, "Saturday")).not.toContainText("changed by you");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Saturday")).toContainText("changed by you");
});

test("a price changes the margin and can be undone", async ({ page }) => {
  await page.goto("/en/products");
  await expect(row(page, "French roll")).toContainText("74%");
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel("Sale price, R$ per unit", { exact: true }), "0.95");
  await editor.getByRole("button", { name: "Save recipe" }).click();
  await expect(row(page, "French roll")).not.toContainText("74%");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "French roll")).toContainText("74%");
});

test("unsaved work is never lost without a question", async ({ page }) => {
  await page.goto("/en/results");
  await page.getByRole("heading", { level: 2 }).first().waitFor();
  await page.getByRole("link", { name: "Orders", exact: true }).click();
  await showOrdersByProduct(page);
  const editor = await openEditor(page, "Ciabatta");
  const order = editor.getByLabel("Farol de Papel, Ciabatta", { exact: true });
  const saved = await order.inputValue();
  await type(order, "77");
  const question = page.getByRole("dialog", { name: "Save the changes?" });

  await page.keyboard.press("Escape");
  await question.getByRole("button", { name: "Keep editing" }).click();
  await expect(order).toHaveValue("77");

  await page.goBack();
  await question.getByRole("button", { name: "Discard" }).click();
  await expect(page).toHaveURL(/\/en\/orders\?by=product$/);
  await openEditor(page, "Ciabatta");
  await expect(order).toHaveValue(saved);

  await type(order, "78");
  await page.goBack();
  await question.getByRole("button", { name: "Save orders" }).click();
  await expect(page.getByText("Orders saved: Ciabatta.")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/results$/);
});

test("the back button closes an editor without leaving the screen", async ({ page }) => {
  await openOrdersByProduct(page);
  await openEditor(page, "Ciabatta");
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "9 customers ordered 6,972 breads and 40 pizzas" })).toBeVisible();
  await expect(row(page, "Ciabatta")).toBeFocused();
});

test("a customer can be removed from a bread and brought back before saving", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "Ciabatta");
  await editor.getByRole("button", { name: "Remove Farol de Papel" }).click();
  await expect(editor.getByText("Farol de Papel removed")).toBeVisible();
  await editor.getByRole("button", { name: "Undo, bring back Farol de Papel" }).click();
  await editor.getByRole("button", { name: "Remove Farol de Papel" }).click();
  await editor.getByRole("button", { name: "Save orders" }).click();
  await openEditor(page, "Ciabatta");
  await expect(editor.getByLabel("Farol de Papel, Ciabatta", { exact: true })).toHaveCount(0);
  await editor.getByRole("button", { name: "Add a customer" }).click();
  await editor.getByRole("button", { name: "Farol de Papel" }).click();
  const order = editor.getByLabel("Farol de Papel, Ciabatta", { exact: true });
  await expect(order).toBeFocused();
  await expect(order).toHaveValue("50");
  await editor.getByRole("button", { name: "Remove Trilho Manso" }).click();
  await editor.getByRole("button", { name: "Save orders" }).click();
  await openEditor(page, "Ciabatta");
  await editor.getByRole("button", { name: "Add a customer" }).click();
  await editor.getByRole("button", { name: "Trilho Manso" }).click();
  await expect(editor.getByLabel("Trilho Manso, Ciabatta", { exact: true })).toHaveValue("120");
});

test("an open order shows what the customer usually sells, also after the ingredients are picked", async ({ page }) => {
  await page.goto("/en/orders");
  await expect(page.getByText("What a customer usually sells appears when you open it.")).toBeVisible();
  const editor = await openEditor(page, "Supermercado Arco do Vale");
  await expect(editor.getByText("usually sells 2,425", { exact: true })).toBeVisible();
  const rolls = editor.getByLabel("Arco do Vale, French roll", { exact: true });
  await expect(rolls).toHaveAccessibleDescription("usually sells 1,694");
  await type(rolls, "1700");
  await expect(rolls).toHaveAccessibleDescription("was 2,050, usually sells 1,694");
  await editor.getByRole("button", { name: "Add a product" }).press("Enter");
  await editor.getByRole("button", { name: "Ciabatta" }).press("Enter");
  await expect(editor.getByLabel("Arco do Vale, Ciabatta", { exact: true })).toHaveAccessibleDescription("was 0");

  await page.goto("/en/production");
  await confirmStep(page, "Confirm picking");
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeFocused();
  await page.goto("/en/orders?item=arco");
  const order = page.getByRole("dialog", { name: "Supermercado Arco do Vale" });
  await expect(order.getByRole("listitem").filter({ hasText: "French roll" })).toContainText("usually sells 1,694");
});

test("a counted stock is corrected and a canceled purchase comes back", async ({ page }) => {
  await page.goto("/en/inventory");
  await countStock(page, "Wheat flour", "100");
  await answerCountQuestion(page, "Yes, it is 100 kg");
  await expect(page.getByRole("heading", { name: "Not enough wheat flour for Wednesday night" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("heading", { name: "Buy chicken breast" })).toBeVisible();
  const undone = page.getByText("Change undone.");
  await expect(undone).toBeVisible();

  const receive = page.getByRole("button", { name: /^Receive/ });
  await expect(receive).toHaveCount(1);
  await cancelPurchase(page, "fresh yeast");
  await expect(receive).toHaveCount(0);
  await expect(undone).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(receive).toHaveCount(1);
  await expect(undone).toHaveCount(1);
  await receive.click();
  await page.getByRole("button", { name: "Confirm arrival" }).click();
  await expect(page.getByText("Received: 2 boxes of fresh yeast.")).toBeVisible();
  await expect(undone).toHaveCount(0);
});

test("a new purchase takes away the offer to bring back the canceled one", async ({ page }) => {
  await page.goto("/en/inventory");
  await cancelPurchase(page, "fresh yeast");
  await expect(page.getByText("Purchase canceled.")).toBeVisible();
  await page.getByRole("button", { name: "I bought it" }).first().click();
  await expect(page.getByRole("button", { name: /^Receive/ })).toHaveCount(1);
  await expect(page.getByText("Purchase canceled.")).toHaveCount(0);
});

test("undo is only offered while it erases nothing newer", async ({ page }) => {
  await page.goto("/en/inventory");
  const undo = page.getByRole("button", { name: "Undo" });
  await buyMissingChicken(page);
  await countStock(page, "Wheat flour", "800");
  await expect(undo).toBeVisible();
  const placeFlour = page.getByRole("button", { name: "I bought it" });
  const receiveFlour = page.getByRole("button", { name: /^Receive .* of wheat flour$/i });
  await placeFlour.click();
  await expect(page.getByText(/^Purchase noted: \d+ sacks of wheat flour\./)).toBeVisible();
  await undo.click();
  await expect(receiveFlour).toHaveCount(0);
  await placeFlour.click();
  await receiveFlour.click();
  await page.getByRole("button", { name: "Confirm arrival" }).click();
  await expect(page.getByRole("heading", { name: "Nothing to buy" })).toBeVisible();
  await expect(page.getByText(/^Received: \d+ sacks of wheat flour\./)).toBeVisible();
  await expect(undo).toHaveCount(1);

  await page.getByRole("link", { name: "Orders", exact: true }).click();
  await showOrdersByProduct(page);
  await changeOrder(page, "Ciabatta", "Farol de Papel", "60");
  await expect(undo).toBeVisible();
  await page.getByRole("link", { name: "Production", exact: true }).click();
  await page.getByRole("button", { name: "Confirm picking" }).click();
  await expect(page.getByRole("heading", { name: "Count what was made" })).toBeVisible();
  await page.getByRole("link", { name: "Orders", exact: true }).click();
  await expect(page.getByText(/^The ingredients were already picked/)).toBeVisible();
  await expect(undo).toHaveCount(0);
});

test("only the first save of a visit says until when it lasts", async ({ page }) => {
  await openOrdersByProduct(page);
  const duration = page.getByText("Saved only in this browser, until Thursday at noon.");
  await changeOrder(page, "Ciabatta", "Farol de Papel", "60");
  await expect(duration).toBeVisible();
  await changeOrder(page, "Ciabatta", "Farol de Papel", "70");
  await expect(duration).toHaveCount(0);
  await page.reload();
  await changeOrder(page, "French roll", "Arco do Vale", "2000");
  await expect(duration).toBeVisible();
});

test("a double click records one purchase, not two", async ({ page }) => {
  await openOrdersByProduct(page);
  await changeOrder(page, "French roll", "Arco do Vale", "9000");
  await changeOrder(page, "Cheese bread", "Arco do Vale", "9000");
  await page.getByRole("link", { name: "Inventory" }).click();
  const place = page.getByRole("button", { name: "I bought it" });
  const receive = page.getByRole("button", { name: /^Receive/ });
  await expect(receive).toHaveCount(1);
  const suppliers = await place.count();
  expect(suppliers).toBeGreaterThan(1);
  await place.first().dblclick();
  await expect(receive).toHaveCount(2);
  await expect(place).toHaveCount(suppliers - 1);
});

test("data that breaks a screen can be thrown away from the error page", async ({ page, consoleProblems }) => {
  await openOrdersByProduct(page);
  await expect(row(page, "French roll")).toBeVisible();
  await page.evaluate(() => {
    const { version } = JSON.parse(localStorage.getItem("bakery-ops-demo") ?? '{"version":11}');
    const state = { run: { productionDate: "2026-08-12" } };
    localStorage.setItem("bakery-ops-demo", JSON.stringify({ version, state }));
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "This screen could not be loaded" })).toBeVisible();
  await page.getByRole("main").getByRole("button", { name: "Restore initial data" }).click();
  await expect(row(page, "French roll")).toBeVisible();
  consoleProblems.length = 0;
});

test("unreadable data starts the demonstration again", async ({ page }) => {
  await openOrdersByProduct(page);
  await page.evaluate(() => localStorage.setItem("bakery-ops-demo", "{broken"));
  await page.reload();
  await expect(row(page, "French roll")).toBeVisible();
});

test("an unknown address says so and leads back", async ({ page, consoleProblems }) => {
  const response = await page.goto("/pt-BR/nope");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Ir para o início" }).click();
  await expect(page.getByRole("heading", { name: "6.972 pães e 40 pizzas para assar" })).toBeVisible();
  consoleProblems.length = 0;
});

test("an address in an unknown language leads to a page that helps", async ({ page, consoleProblems }) => {
  for (const address of ["/%", "/fr/production"]) {
    const response = await page.goto(address);
    expect(response?.status()).toBe(404);
  }
  await expect(page.getByRole("link", { name: "Go to the home page" })).toBeVisible();
  await page.goto("/pt-br/orders");
  await expect(page).toHaveURL(/\/pt-BR\/orders$/);
  consoleProblems.length = 0;
});

test("a change made in one window appears in the other", async ({ page, context }) => {
  await page.goto("/en/results");
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date("2026-08-12T12:00:00-03:00"));
  await other.goto("/en/production");
  await other.getByRole("button", { name: "Confirm picking" }).click();
  await expect(other.getByRole("button", { name: "Confirm production" })).toBeVisible();
  await page.getByRole("link", { name: "Production", exact: true }).click();
  await expect(page.getByRole("button", { name: "Confirm production" })).toBeVisible();
  await other.getByRole("button", { name: "Confirm production" }).click();
  await expect(page.getByRole("button", { name: "Confirm and close the night" })).toBeVisible();
});

test("a change that cannot be saved is explained and stays in the editor", async ({ page }) => {
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "Ciabatta");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  const order = editor.getByLabel("Farol de Papel, Ciabatta", { exact: true });
  await type(order, "61");
  await editor.getByRole("button", { name: "Save orders" }).click();
  await expect(editor.getByText("This browser does not allow saving")).toBeVisible();
  await expect(order).toHaveValue("61");
});

test("the language can be changed without losing the screen or the data", async ({ page }) => {
  await page.goto("/en/production/next-nights");
  const editor = await openEditor(page, "Friday");
  await type(editor.getByLabel("White loaf for Saturday", { exact: true }), "200");
  await editor.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText("Plan saved: Friday.")).toBeVisible();
  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/\/pt-BR\/production\/next-nights$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /^Mudar Sexta/ }).click();
  await expect(page.getByLabel("Pão de forma para sábado", { exact: true })).toHaveValue("200");
});

test("the menu does not come back open with the previous language", async ({ page }) => {
  await page.goto("/en/orders");
  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Português" }).click();
  await expect(page.getByRole("heading", { name: "Pedidos", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

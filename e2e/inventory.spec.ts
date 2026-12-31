import { expect, test } from "./fixtures";
import { answerCountQuestion, buyMissingChicken, countStock, openArrival, openEditor, row, type } from "./steps";

const FLOUR_COUNT = "Wheat flour in stock, in kilograms";
const FLOUR_PRICE = "Price of a 25 kg sack, R$";
const YEAST_PACKS = "Packs of Fresh yeast";
const YEAST_INVOICE_PRICE = "Price on the invoice, R$ per box, Fresh yeast";

test("a purchase is made, undone and made again", async ({ page }) => {
  await page.goto("/en/inventory");
  await expect(row(page, "Fresh yeast")).toContainText("6 days");
  await buyMissingChicken(page);
  await countStock(page, "Wheat flour", "1300");
  const buy = page.getByRole("region", { name: "Buy by Friday, August 14 Moinho Espiga de Vidro" });
  const answer = page.getByRole("main").getByRole("heading", { level: 2 }).first();
  const receive = page.getByRole("button", { name: /^Receive .* of wheat flour$/i });
  await expect(answer).toHaveText("Buy wheat flour");
  await buy.getByRole("button", { name: "I bought it" }).press("Enter");
  await expect(answer).toHaveText("Nothing to buy");
  await expect(answer).toBeFocused();
  await expect(page.getByText("Arrives on Friday, August 14")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(receive).toHaveCount(0);
  await expect(row(page, "Wheat flour")).toContainText("1,300 kg in stock");
  await buy.getByRole("button", { name: "I bought it" }).press("Enter");
  await expect(receive).toHaveCount(1);
});

test("a purchase that arrives after the night that needs it keeps its warning until it arrives", async ({ page }) => {
  const shortNight = page.getByRole("heading", { name: "Not enough salt for Thursday night", level: 2 });
  const bought = page.getByRole("button", { name: "I bought it" });
  await page.goto("/en/inventory");
  await page.getByRole("button", { name: /^See the other/ }).click();
  await countStock(page, "Salt", "5");
  await answerCountQuestion(page, "Yes, it is 5 kg");
  await expect(page.getByText("It can no longer arrive before Thursday night.")).toBeVisible();
  await bought.first().press("Enter");
  await expect(shortNight).toBeFocused();
  await bought.press("Enter");
  await expect(bought).toHaveCount(0);
  await expect(shortNight).toBeVisible();
  await expect(
    page.getByText("What is missing is on the way. The night can only start when it arrives."),
  ).toBeVisible();

  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("link", { name: /^Not enough salt for Thursday night/ }).click();
  const arrival = await openArrival(page, "salt");
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Nothing to buy" })).toBeVisible();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("link", { name: /^Semi-cured cheese/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /salt/ })).toHaveCount(0);
});

test("an order is copied as a text to send", async ({ page }) => {
  await page.goto("/en/inventory");
  await page.evaluate(() => {
    navigator.clipboard.writeText = async (text) => document.body.setAttribute("data-copied", text);
  });
  await buyMissingChicken(page);
  await countStock(page, "Wheat flour", "1300");
  await page.getByRole("button", { name: "Copy order" }).click();
  await expect(page.getByRole("button", { name: "Order copied" })).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute(
    "data-copied",
    /^Order from Padaria Modelo\n\d+ sacks of 25\skg of wheat flour\nDeliver by Monday, August 17$/,
  );
  await countStock(page, "Wheat flour", "1200");
  await expect(page.getByRole("button", { name: "Copy order" })).toBeVisible();
});

test("a browser that refuses to copy says so", async ({ page }) => {
  await page.goto("/en/inventory");
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
  });
  await page.getByRole("button", { name: "Copy order" }).click();
  await expect(page.getByText("The browser did not allow copying.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy order" })).toBeVisible();
});

test("a count typed in sacks is asked about and saved in kilograms", async ({ page }) => {
  await page.goto("/en/inventory");
  const editor = await openEditor(page, "Wheat flour");
  const count = editor.getByLabel(FLOUR_COUNT);
  await expect(editor.getByText("Type kilograms. 1 sack = 25 kg")).toBeVisible();
  await type(count, "40");
  await expect(editor.getByText("40 kg = 1 sack and 15 kg")).toBeVisible();
  await editor.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(page.getByText(/^Wheat flour goes from [\d,.]+\skg to 40\skg\.$/)).toBeVisible();
  await answerCountQuestion(page, "Go back");
  await expect(count).toHaveValue("40.00");
  await editor.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await answerCountQuestion(page, "It is 40 sacks: 1,000 kg");
  await expect(page.getByText("Saved: Wheat flour.")).toBeVisible();
  await expect(row(page, "Wheat flour")).toContainText("1,000 kg in stock");
});

test("a strange count is asked about also when it is saved on the way out", async ({ page }) => {
  await page.goto("/en/inventory");
  const editor = await openEditor(page, "Wheat flour");
  await type(editor.getByLabel(FLOUR_COUNT), "40");
  await page.keyboard.press("Escape");
  const unsaved = page.getByRole("dialog", { name: "Save the changes?" });
  await unsaved.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(unsaved).toHaveCount(0);
  await answerCountQuestion(page, "Yes, it is 40 kg");
  await expect(editor).toHaveCount(0);
  await expect(row(page, "Wheat flour")).toContainText("40 kg in stock");
});

test("a count and a price are saved and undone together", async ({ page }) => {
  await page.goto("/en/inventory");
  const flour = row(page, "Wheat flour");
  const before = (await flour.textContent()) ?? "";
  const editor = await openEditor(page, "Wheat flour");
  await expect(editor.getByText("Changes the cost of 8 products")).toBeVisible();
  await type(editor.getByLabel(FLOUR_COUNT), "1500");
  await type(editor.getByLabel(FLOUR_PRICE), "90");
  await editor.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await expect(flour).toContainText("1,500 kg in stock");
  await openEditor(page, "Wheat flour");
  await expect(editor.getByLabel(FLOUR_PRICE)).toHaveValue("90.00");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(flour).toHaveText(before);
  await openEditor(page, "Wheat flour");
  await expect(editor.getByLabel(FLOUR_PRICE)).toHaveValue("87.50");
});

test("a purchase that did not arrive is canceled in its panel and comes back", async ({ page }) => {
  await page.goto("/en/inventory");
  const arrival = await openArrival(page, "fresh yeast");
  await type(arrival.getByLabel(YEAST_PACKS, { exact: true }), "0");
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await expect(arrival.getByText("If nothing arrived, cancel the purchase.")).toBeVisible();
  await arrival.getByRole("button", { name: "Cancel purchase" }).press("Enter");
  await expect(arrival).toHaveCount(0);
  await expect(page.getByText("Purchase canceled.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Buy chicken breast and fresh yeast", level: 2 })).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(page.getByText("Arrives today")).toBeVisible();
});

test("less arrives, the rest stays on the way and the receipt is undone", async ({ page }) => {
  await page.goto("/en/inventory");
  await buyMissingChicken(page);
  const arrival = await openArrival(page, "fresh yeast");
  await type(arrival.getByLabel(YEAST_PACKS, { exact: true }), "1");
  await expect(arrival.getByText("What is missing stays on the way.")).toBeVisible();
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  const received = page.getByText("Received: 1 of 2 boxes of fresh yeast. The rest stays on the way.");
  await expect(received).toBeVisible();
  await expect(page.getByText("Missing from the delivery")).toBeVisible();
  await expect(row(page, "Fresh yeast")).toContainText("10 kg on the way");

  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(received).toHaveCount(0);
  const onTheWay = page.getByRole("region", { name: "On the way" }).getByRole("listitem");
  await expect(onTheWay).toHaveText([/Arrives today/, /Arrives on Thursday, August 13/]);
  await expect(row(page, "Fresh yeast")).toContainText("20 kg on the way");
});

test("the price on the invoice changes the margin of every product that uses the ingredient", async ({ page }) => {
  await page.goto("/en/products");
  await expect(row(page, "French roll")).toContainText("74%");
  await page.goto("/en/inventory");
  const arrival = await openArrival(page, "fresh yeast");
  await type(arrival.getByLabel(YEAST_INVOICE_PRICE), "400");
  await expect(arrival.getByText("R$800.00")).toBeVisible();
  await expect(arrival.getByText("Changes the cost of 8 products")).toBeVisible();
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await expect(page.getByText("Received: 2 boxes of fresh yeast.")).toBeVisible();
  await page.goto("/en/products");
  await expect(row(page, "French roll")).toContainText("70%");
});

test("chicken bought for a special order arrives at a higher price, and the coxinha leaves less", async ({ page }) => {
  await page.goto("/en/products");
  await expect(row(page, "Chicken coxinha")).toContainText("58%");
  await page.goto("/en/inventory");
  await buyMissingChicken(page);
  const arrival = await openArrival(page, "chicken breast");
  await type(arrival.getByLabel(/^Price on the invoice/), "390");
  await expect(arrival.getByText("The cost of Chicken coxinha goes from R$0.46 to R$0.49.")).toBeVisible();
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await expect(page.getByText("Received: 1 box of chicken breast.")).toBeVisible();
  await page.goto("/en/products");
  await expect(row(page, "Chicken coxinha")).toContainText("55%");
});

test("strange numbers of a delivery are asked about", async ({ page }) => {
  await page.goto("/en/inventory");
  const arrival = await openArrival(page, "fresh yeast");
  const packs = arrival.getByLabel(YEAST_PACKS, { exact: true });
  const confirm = arrival.getByRole("button", { name: "Confirm arrival" });
  await type(packs, "3");
  await type(arrival.getByLabel(YEAST_INVOICE_PRICE), "1800");
  await confirm.press("Enter");
  const question = page.getByRole("dialog", { name: "Are these 2 differences right?" });
  await expect(question).toContainText("was 2 boxes");
  await expect(question).toContainText("was R$180.00");
  await question.getByRole("button", { name: "Go back" }).press("Enter");
  await expect(question).toHaveCount(0);
  await expect(packs).toHaveValue("3");
  await confirm.press("Enter");
  await question.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await expect(page.getByText("Received: 3 boxes of fresh yeast.")).toBeVisible();
});

test("a receipt can no longer be undone when another window uses what arrived", async ({ page, context }) => {
  await page.goto("/en/inventory");
  const arrival = await openArrival(page, "fresh yeast");
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeVisible();
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date("2026-08-12T12:00:00-03:00"));
  await other.goto("/en/production");
  await other.getByRole("button", { name: "Confirm picking" }).click();
  await expect(other.getByRole("button", { name: "Confirm production" })).toBeVisible();
  await expect(undo).toHaveCount(0);
});

test("what only special orders use is reserved for them, and says for whom", async ({ page }) => {
  await page.goto("/en/inventory");
  await expect(page.getByRole("heading", { name: "Buy chicken breast", level: 2 })).toBeVisible();
  const buy = page.getByRole("region", { name: /^Buy by Thursday, August 13/ });
  await expect(buy).toContainText("1 box of 20 kg, for Marta Luneta");
  await expect(row(page, "Chicken breast")).toContainText("special orders only");
  const editor = await openEditor(page, "Chicken breast");
  await expect(editor.getByText("Special orders", { exact: true })).toBeVisible();
  await expect(editor.getByText(/^For the deliveries until/)).toHaveCount(0);
});

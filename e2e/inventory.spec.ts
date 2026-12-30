import { expect, test } from "./fixtures";
import { answerCountQuestion, buyMissingChicken, countStock, openEditor, row, type } from "./steps";

const FLOUR_COUNT = "Wheat flour in stock, in kilograms";
const FLOUR_PRICE = "Price of a 25 kg sack, R$";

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

test("an order is copied as a text to send", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/inventory");
  await buyMissingChicken(page);
  await countStock(page, "Wheat flour", "1300");
  await page.getByRole("button", { name: "Copy order" }).click();
  await expect(page.getByRole("button", { name: "Order copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /^Order from Padaria Modelo\n\d+ sacks of 25 kg of wheat flour\nDeliver by Monday, August 17$/,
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
  await expect(page.getByText(/^Wheat flour goes from [\d,.]+ kg to 40 kg\.$/)).toBeVisible();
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

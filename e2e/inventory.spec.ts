import { expect, test } from "./fixtures";
import { answerCountQuestion, countStock, openEditor, row, type } from "./steps";

const FLOUR_COUNT = "Wheat flour in stock, in kilograms";
const FLOUR_PRICE = "Price of a 25 kg sack, R$";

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
  await expect(editor.getByText("Changes the cost of 6 products")).toBeVisible();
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

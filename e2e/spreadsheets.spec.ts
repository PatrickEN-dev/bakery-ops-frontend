import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openEditor, openMenuOnPhone, type } from "./steps";

const ORDERS = [
  "Cliente;Produto;Entrega;Quantidade",
  "Arco do Vale;Pão francês;13/08/2026;2.100",
  "Farol de Papel;Siabatta;13/08/2026;77",
  "Mercado Desconhecido;Pão francês;13/08/2026;10",
].join("\n");

const PAYROLL = ["Funcionário;Cargo;Salário", "Ana;Padeira;2.500,00", "Rui;Motorista;2.300,00"].join("\n");

const fileOf = (name: string, content: string | Buffer) => ({
  name,
  mimeType: "text/csv",
  buffer: Buffer.from(content),
});

const choose = (page: Page, file: ReturnType<typeof fileOf>) => page.locator("input[type=file]").setInputFiles(file);

const answerOf = (page: Page) => page.getByRole("main").getByRole("heading", { level: 2 });

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

test("orders from a spreadsheet are checked, applied and undone with the keyboard", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  await expectAccessible(page);
  await choose(page, fileOf("orders.csv", ORDERS));
  await expect(answerOf(page)).toHaveText("1 change to check");
  await expect(answerOf(page)).toBeFocused();
  await expectAccessible(page);

  const question = page.getByRole("group", { name: /Siabatta.* the same as Ciabatta\?/ });
  await question.getByRole("radio", { name: "Yes" }).press("Space");
  await expect(answerOf(page)).toHaveText("2 changes to check");
  await expect(question.getByRole("radio", { name: "Yes" })).toBeFocused();
  await page.locator("summary", { hasText: "Name not found in the site" }).press("Enter");
  await expect(page.getByText(/row 4: .*Mercado Desconhecido/)).toBeVisible();

  await page.getByRole("button", { name: "Apply 2 changes" }).press("Enter");
  await expect(answerOf(page)).toHaveText("2 changes applied");
  await expect(answerOf(page)).toBeFocused();
  await expect(page.getByText("1 row was left out.")).toBeVisible();
  await expect(page.getByText("Name not found in the site")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("link", { name: "Next bake", exact: true }).press("Enter");
  const rolls = await openEditor(page, "French roll");
  await expect(rolls.getByLabel("Arco do Vale, French roll", { exact: true })).toHaveValue("2,100");
  await page.keyboard.press("Escape");
  const ciabatta = await openEditor(page, "Ciabatta");
  const order = ciabatta.getByLabel("Farol de Papel, Ciabatta", { exact: true });
  await expect(order).toHaveValue("77");
  await type(order, "78");
  await ciabatta.getByRole("button", { name: "Save orders" }).press("Enter");
  await expect(page.getByText("Orders saved: Ciabatta.")).toBeVisible();

  await page.goBack();
  await page.getByRole("button", { name: "Undo the import" }).press("Enter");
  await expect(answerOf(page)).toHaveText("1 value went back");
  await expect(page.getByText("1 value changed after the import and stayed as it is.")).toBeVisible();
});

test("everything that is downloaded can come back, and only what was edited changes", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download everything" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("bakery-data-2026-08-12.xlsx");
  const workbook = await readFile(await download.path());

  await choose(page, fileOf("bakery-data.xlsx", workbook));
  await expect(answerOf(page)).toHaveText("Nothing to change");
  await expect(page.getByRole("button", { name: /^Apply/ })).toHaveCount(0);

  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Recipes" }).click();
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel(/^Sale price of French roll/), "0.95");
  await editor.getByRole("button", { name: "Save prices" }).click();
  await expect(page.getByText(/^Prices saved/)).toBeVisible();
  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Spreadsheets" }).click();
  await expect(answerOf(page)).toHaveText("1 question before changing anything");
  const question = page.getByRole("group", { name: /when this file was exported/ });
  await question.getByText("No").click();
  await expect(answerOf(page)).toHaveText("Nothing to change");
  await question.getByText("Yes").click();
  await expect(page.getByRole("listitem").filter({ hasText: "French roll" })).toContainText("R$0.95");
  await page.getByRole("button", { name: "Apply 1 change" }).click();
  await expect(answerOf(page)).toHaveText("1 change applied");
});

for (const { name, content, problem } of [
  { name: "report.xlsx", content: "<html><table><tr><td>1</td></tr></table></html>", problem: "not a spreadsheet" },
  { name: "broken.xlsx", content: Buffer.from("PK\u0003\u0004broken"), problem: "could not be read" },
  { name: "empty.csv", content: "", problem: "no filled cell" },
]) {
  test(`${name} is refused with a reason and changes nothing`, async ({ page }) => {
    await page.goto("/en/spreadsheets");
    await choose(page, fileOf(name, content));
    await expect(page.getByRole("alert").filter({ hasText: name })).toContainText(problem);
    await expect(page.getByRole("alert").filter({ hasText: name })).toContainText("Nothing was changed.");
    await expect(answerOf(page)).toHaveText("Bring in a spreadsheet");
    await expectAccessible(page);
  });
}

test("a spreadsheet about something else is recognised as not from this bakery", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  await choose(page, fileOf("payroll.csv", PAYROLL));
  await expect(answerOf(page)).toHaveText("This is not a spreadsheet of this bakery");
  await expect(page.getByRole("button", { name: /^Apply/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Choose another file" }).click();
  await expect(answerOf(page)).toBeFocused();
});

test("a spreadsheet can be dropped on the page, one at a time", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  const drop = async (...names: string[]) => {
    const dataTransfer = await page.evaluateHandle(
      ({ content, names }) => {
        const transfer = new DataTransfer();
        for (const name of names) transfer.items.add(new File([content], name, { type: "text/csv" }));
        return transfer;
      },
      { content: ORDERS, names },
    );
    await page.getByText(/^Excel \(\.xlsx\) or CSV/).dispatchEvent("drop", { dataTransfer });
  };
  await drop("monday.csv", "tuesday.csv");
  await expect(page.getByText("Choose one file at a time.")).toBeVisible();
  await drop("orders.csv");
  await expect(answerOf(page)).toHaveText("1 change to check");
});

test("a second file chosen right after a large one is the one that counts", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  const rows = Array.from({ length: 9_000 }, (_, index) => `Item ${index};${index};note;${index}`);
  const input = page.locator("input[type=file]");
  await input.setInputFiles(fileOf("large.csv", ["Produto;Quantidade;Obs;Total", ...rows].join("\n")));
  await input.setInputFiles(fileOf("orders.csv", ORDERS));
  await expect(answerOf(page)).toHaveText("1 change to check");
  await expect(page.getByText("orders.csv")).toBeVisible();
});

test("the file never leaves the browser", async ({ page, baseURL }) => {
  await page.goto("/en/spreadsheets");
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (request) => {
    const { origin, protocol } = new URL(request.url());
    const isOwnRead = request.method() === "GET" && request.postData() === null && origin === baseURL;
    if (!isOwnRead && protocol !== "blob:") requests.push(`${request.method()} ${request.url()}`);
  });
  await choose(page, fileOf("orders.csv", ORDERS));
  await page.getByRole("button", { name: "Apply 1 change" }).click();
  await expect(answerOf(page)).toHaveText("1 change applied");
  expect(requests).toEqual([]);
});

test("a change in another window updates what the spreadsheet would change", async ({ page, context }) => {
  await page.goto("/en/spreadsheets");
  await choose(page, fileOf("orders.csv", ORDERS));
  await expect(answerOf(page)).toHaveText("1 change to check");
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date("2026-08-12T12:00:00-03:00"));
  await other.goto("/en/spreadsheets");
  await choose(other, fileOf("orders.csv", ORDERS));
  await other.getByRole("button", { name: "Apply 1 change" }).click();
  await expect(answerOf(page)).not.toHaveText("1 change to check");
  await expect(page.getByRole("button", { name: /^Apply/ })).toHaveCount(0);
});

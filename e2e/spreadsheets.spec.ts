import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openEditor, openMenuOnPhone, showOrdersByProduct, type } from "./steps";

const ORDERS = [
  "Cliente;Produto;Entrega;Quantidade",
  "Arco do Vale;Pão francês;13/08/2026;2.100",
  "Farol de Papel;Siabatta;13/08/2026;77",
  "Mercado Desconhecido;Pão francês;13/08/2026;10",
].join("\n");

const PAYROLL = ["Funcionário;Cargo;Salário", "Ana;Padeira;2.500,00", "Rui;Motorista;2.300,00"].join("\n");

const MISSING_SALES = [
  "Entrega;Cliente;Produto;Entregue;Vendido",
  "11/08/2026;Relógio de Açúcar;Pão francês;50;45",
  "11/08/2026;Relógio de Açúcar;Pão de forma;2;2",
  "11/08/2026;Relógio de Açúcar;Ciabatta;40;40",
  "11/08/2026;Relógio de Açúcar;Pão doce;30;0",
  "11/08/2026;Relógio de Açúcar;Pão de queijo;80;80",
  "11/08/2026;Trilho Manso;Ciabatta;80;81",
  "11/08/2026;Arco do Vale;Pão francês;1;1",
].join("\n");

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
  await page.locator("summary", { hasText: "Name not registered" }).press("Enter");
  await expect(page.getByText(/row 4: .*Mercado Desconhecido/)).toBeVisible();

  await page.getByRole("button", { name: "Apply 2 changes" }).press("Enter");
  await expect(answerOf(page)).toHaveText("2 changes applied");
  await expect(answerOf(page)).toBeFocused();
  await expect(page.getByText("1 value was left out.")).toBeVisible();
  await expect(page.getByText("Name not registered")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("link", { name: "Orders", exact: true }).press("Enter");
  await showOrdersByProduct(page);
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
  await expect(answerOf(page)).toHaveText("1 value restored");
  await expect(page.getByText("1 value changed after the import, so it was left as it is.")).toBeVisible();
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
  await page.getByRole("link", { name: "Recipes and prices" }).click();
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel("Sale price, R$ per unit", { exact: true }), "0.95");
  await editor.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Recipe saved: French roll.")).toBeVisible();
  await openMenuOnPhone(page);
  await page.getByRole("link", { name: "Import and export" }).click();
  await expect(answerOf(page)).toHaveText("1 question to answer first");
  const question = page.getByRole("group", { name: /changed here after you downloaded this file/ });
  await expect(question).toHaveAccessibleDescription(/French roll: from R\$0\.95 to R\$0\.58/);
  await question.getByText("No").click();
  await expect(answerOf(page)).toHaveText("Nothing to change");
  await expect(page.getByText("You kept the current value")).toBeVisible();
  await question.getByText("Yes").click();
  await expect(page.getByRole("region", { name: "Sale prices" }).getByRole("listitem")).toContainText("R$0.95");
  await page.getByRole("button", { name: "Apply 1 change" }).click();
  await expect(answerOf(page)).toHaveText("1 change applied");
});

test("the sales still missing come from a spreadsheet, and the ones with an answer stay as they are", async ({
  page,
}) => {
  await page.goto("/en/spreadsheets");
  const file = fileOf("sales.csv", MISSING_SALES);
  await choose(page, file);
  await expect(answerOf(page)).toHaveText("5 changes to check");
  const changes = page.getByRole("region", { name: "Sales by customer" }).getByRole("listitem");
  await expect(changes).toHaveCount(5);
  await expect(changes.first()).toContainText(/Relógio de Açúcar, French roll, Tue.*Aug 11/);
  await expect(page.getByText("More sold than delivered")).toBeVisible();
  await expect(page.getByText("This sale already has an answer. To change it, use Leftovers")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Apply 5 changes" }).click();
  await expect(answerOf(page)).toHaveText("5 changes applied");
  await page.getByRole("button", { name: "Undo the import" }).click();
  await expect(answerOf(page)).toHaveText("5 values restored");

  await choose(page, file);
  await page.getByRole("button", { name: "Apply 5 changes" }).click();
  await expect(answerOf(page)).toHaveText("5 changes applied");
  await page.goto("/en/orders/leftovers");
  await expect(page.getByRole("listitem").filter({ hasText: "Relógio de Açúcar" })).toContainText("35");
  await expect(page.getByRole("listitem").filter({ hasText: "Trilho Manso" })).toContainText("no answer yet");
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "Relógio de Açúcar" })).toContainText("35");
});

for (const { name, content, problem } of [
  { name: "report.xlsx", content: "<html><table><tr><td>1</td></tr></table></html>", problem: "not a spreadsheet" },
  { name: "broken.xlsx", content: Buffer.from("PK\u0003\u0004broken"), problem: "could not be read" },
  { name: "empty.csv", content: "", problem: "is empty" },
]) {
  test(`${name} is refused with a reason and changes nothing`, async ({ page }) => {
    await page.goto("/en/spreadsheets");
    await choose(page, fileOf(name, content));
    await expect(page.getByRole("alert").filter({ hasText: name })).toContainText(problem);
    await expect(page.getByRole("alert").filter({ hasText: name })).toContainText("Nothing was changed.");
    await expect(answerOf(page)).toHaveText("Import a spreadsheet");
    await expectAccessible(page);
  });
}

test("a spreadsheet about something else is refused and lets the person choose again", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  await choose(page, fileOf("payroll.csv", PAYROLL));
  await expect(answerOf(page)).toHaveText("This spreadsheet is not from this bakery");
  await expect(page.getByRole("button", { name: /^Apply/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Download everything" })).toBeVisible();
  await expectAccessible(page);
  const dialog = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose another file" }).click();
  await (await dialog).setFiles(fileOf("orders.csv", ORDERS));
  await expect(answerOf(page)).toHaveText("1 change to check");
  await expect(answerOf(page)).toBeFocused();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(answerOf(page)).toHaveText("Import a spreadsheet");
  await expect(answerOf(page)).toBeFocused();
});

test("a strange value has its own question, and the result tells everything that was not used", async ({ page }) => {
  const stock = ["Ingrediente;Saldo kg;Fornecedor", "Sal;40;A", "Açúcar;70;A", "Margarina;0,5;B"].join("\n");
  await page.goto("/pt-BR/spreadsheets");
  await choose(page, fileOf("estoque.csv", stock));
  await expect(answerOf(page)).toHaveText("2 mudanças para conferir");
  const question = page.getByRole("group", { name: /Margarina.*0,50\skg/ });
  await question.getByText("Não", { exact: true }).click();
  await expect(page.getByText("Você não confirmou este valor")).toBeVisible();
  await page.getByRole("button", { name: "Aplicar 2 mudanças" }).click();
  await expect(answerOf(page)).toHaveText("2 mudanças aplicadas");
  await expect(page.getByText("1 valor ficou de fora.")).toBeVisible();
  await page.locator("summary", { hasText: "Você não confirmou este valor" }).click();
  await expect(page.getByText(/linha 4: .*Margarina.*0,50\skg/)).toBeVisible();
  await expect(page.getByText(/Colunas não usadas em .*Fornecedor/)).toBeVisible();
  await expectAccessible(page);
});

test("a question without an answer is told after applying", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  await choose(page, fileOf("orders.csv", ORDERS));
  await page.getByRole("button", { name: "Apply 1 change" }).click();
  await expect(answerOf(page)).toHaveText("1 change applied");
  await expect(page.getByText("Nothing was left out")).toHaveCount(0);
  await page.locator("summary", { hasText: "Questions you did not answer" }).click();
  await expect(page.getByText(/Siabatta.* the same as Ciabatta\?/)).toBeVisible();
});

test("long names from the file never make a small phone scroll sideways", async ({ page }) => {
  const longName = "ExportacaoPedidosClientes20270310120000.csv";
  const longTitles = [
    "Cliente;Produto;Entrega;Quantidade;ObservacoesDoClienteSobreAEntrega_2026",
    "Arco do Vale;Pão francês;13/08/2026;2100;",
    "Farol de Papel;Siabattaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa;13/08/2026;77;",
    "Farol de Papel;Siabatta;13/08/2026;77;",
  ].join("\n");
  const expectToFit = () =>
    expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBe(0);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/pt-BR/spreadsheets");

  await choose(page, fileOf(longName, ""));
  await expect(page.getByRole("alert").filter({ hasText: longName.slice(0, 20) })).toBeVisible();
  await expectToFit();

  await choose(page, fileOf(longName, longTitles));
  await expect(answerOf(page)).toHaveText("1 mudança para conferir");
  await expect(page.getByRole("group", { name: /Siabatta/ })).toBeVisible();
  for (const summary of await page.locator("summary").all()) await summary.click();
  await expectToFit();

  await page.getByRole("button", { name: "Aplicar 1 mudança" }).click();
  await expect(answerOf(page)).toHaveText("1 mudança aplicada");
  await expectToFit();
});

test("orders dated for another day wait for an answer and say which date the file has", async ({ page }) => {
  const orders = [
    "Pedidos para entrega em 20/08/2026",
    "Cliente;Pão francês;;Ciabatta",
    "Arco do Vale;1500;200;30",
  ].join("\n");
  await page.goto("/en/spreadsheets");
  await choose(page, fileOf("orders.csv", orders));
  await expect(answerOf(page)).toHaveText("2 questions to answer first");
  const bake = page.getByRole("group", { name: /says .*20\/08\/2026.* the night of Wednesday, August 12\?/ });
  const untitled = page.getByRole("group", { name: /^Column C of .* has numbers but no title/ });
  await expectAccessible(page);
  await untitled.getByRole("radio", { name: "Yes" }).press("Space");
  await bake.getByRole("radio", { name: "Yes" }).press("Space");
  await expect(answerOf(page)).toHaveText("2 changes to check");
  await bake.getByRole("radio", { name: "No" }).press("Space");
  await expect(page.locator("summary", { hasText: "only taken for the night shown in Orders" })).toBeVisible();
  await expect(page.getByText(/row 3: .*20\/08\/2026/).first()).toBeVisible();
});

test("a long list opens and closes with one button", async ({ page }) => {
  const customers = ["Arco do Vale", "Lua de Quintal", "Farol de Papel"];
  const breads = ["Pão de forma", "Ciabatta", "Pão doce", "Pão de queijo"];
  const orders = customers.flatMap((customer) => breads.map((bread) => `${customer};${bread};13/08/2026;99`));
  await page.goto("/en/spreadsheets");
  await choose(page, fileOf("orders.csv", ["Cliente;Produto;Entrega;Quantidade", ...orders].join("\n")));
  await expect(answerOf(page)).toHaveText("12 changes to check");
  const changes = page.getByRole("main").getByRole("listitem").filter({ hasText: "99" });
  await expect(changes).toHaveCount(10);
  const more = page.getByRole("button", { name: "See all 12" });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.press("Enter");
  await expect(changes).toHaveCount(12);
  const fewer = page.getByRole("button", { name: "See fewer" });
  await expect(fewer).toBeFocused();
  await expect(fewer).toHaveAttribute("aria-expanded", "true");
  await fewer.press("Enter");
  await expect(changes).toHaveCount(10);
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
    await page.getByText("or drop it here").dispatchEvent("drop", { dataTransfer });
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

test("a file dialog that stays open while the first file is read still gives its file", async ({ page }) => {
  await page.goto("/en/spreadsheets");
  const opened = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a file" }).click();
  const dialog = await opened;
  await page.locator("input[type=file]").setInputFiles(fileOf("first.csv", "Produto;Quantidade\nBroa;1"));
  await expect(answerOf(page)).toHaveText("This spreadsheet is not from this bakery");
  await dialog.setFiles(fileOf("orders.csv", ORDERS));
  await expect(answerOf(page)).toHaveText("1 change to check");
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

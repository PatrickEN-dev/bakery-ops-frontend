import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openEditor, type } from "./steps";

const screens = [
  { path: "/en", title: "Home", answer: "6,972 breads to bake" },
  { path: "/en/orders", title: "Orders", answer: "8 customers ordered 6,972 breads" },
  { path: "/en/production", title: "Production", answer: "Pick the ingredients" },
  { path: "/en/production/next-nights", title: "Next nights", answer: "Saturday is the busiest night" },
  { path: "/en/inventory", title: "Inventory", answer: "Nothing to buy" },
  { path: "/en/results", title: "Results", answer: /^Sales are \d+% below the 7 days before$/ },
  { path: "/en/products", title: "Recipes and prices", answer: "Chicken coxinha has the lowest margin" },
  { path: "/en/spreadsheets", title: "Import and export", answer: "Import a spreadsheet" },
  { path: "/pt-BR", title: "Início", answer: "6.972 pães para assar" },
  { path: "/pt-BR/orders", title: "Pedidos", answer: "8 clientes pediram 6.972 pães" },
  { path: "/pt-BR/production", title: "Produção", answer: "Separar os ingredientes" },
  { path: "/pt-BR/production/next-nights", title: "Próximas noites", answer: "Sábado é a noite mais pesada" },
  { path: "/pt-BR/inventory", title: "Estoque", answer: "Nada para comprar" },
  { path: "/pt-BR/results", title: "Resultados", answer: /^Vendemos \d+% a menos que nos 7 dias anteriores$/ },
  { path: "/pt-BR/products", title: "Receitas e preços", answer: "Coxinha de frango deixa a menor margem" },
  { path: "/pt-BR/spreadsheets", title: "Importar e exportar", answer: "Importar planilha" },
];

const NARROWEST_PHONE = 320;
const SMALLEST_SIDE_BY_SIDE = 900;

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function expectAccessible(page: Page) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map(({ finished }) => finished)));
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

for (const { path, title, answer } of screens) {
  test(`${path} answers its question, is accessible and fits the window`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 2, name: answer })).toBeVisible();
    await expect(page).toHaveTitle(`${title} | Padaria Modelo`);
    await expectAccessible(page);
    await expectNoSidewaysScroll(page);
    for (const width of [NARROWEST_PHONE, SMALLEST_SIDE_BY_SIDE]) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoSidewaysScroll(page);
    }
  });
}

const editors = [
  { path: "/en/orders", row: "Supermercado Arco do Vale", field: "Arco do Vale, French roll" },
  { path: "/en/production/next-nights", row: "Saturday", field: "White loaf for Sunday" },
  { path: "/en/inventory", row: "Wheat flour", field: "Wheat flour in stock, in kilograms" },
  { path: "/en/products", row: "Cheese bread", field: "Sale price, R$ per unit" },
];

for (const { path, row, field } of editors) {
  test(`the editor of ${path} is accessible, also with a refused number and with the question open`, async ({
    page,
  }) => {
    await page.goto(path);
    const editor = await openEditor(page, row);
    await expectAccessible(page);
    await expectNoSidewaysScroll(page);
    const input = editor.getByLabel(field, { exact: true });
    await type(input, "7");
    await type(input, "7x");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expectAccessible(page);
    await editor.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("dialog", { name: "Save the changes?" })).toBeVisible();
    await expectAccessible(page);
  });
}

test("the panel of a new product is accessible with an open ingredient and with a problem", async ({ page }) => {
  await page.goto("/en/products?item=new");
  const editor = page.getByRole("dialog", { name: "New product" });
  await editor.getByRole("button", { name: "Add an ingredient" }).press("Enter");
  await expectAccessible(page);
  await editor.getByRole("button", { name: "New ingredient", exact: true }).press("Enter");
  await editor.getByRole("button", { name: "Create product" }).press("Enter");
  await expect(editor.getByText("Give it a name.")).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);
});

test("the root address follows the language of the browser", async ({ browser }) => {
  for (const [locale, address] of [
    ["pt-BR", "/pt-BR"],
    ["de-DE", "/en"],
  ]) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveURL(new RegExp(`${address}$`));
    await context.close();
  }
});

for (const [before, now] of [
  ["/en/day-close", "/en/production"],
  ["/pt-BR/week", "/pt-BR/production/next-nights"],
  ["/en/recipes", "/en/products"],
  ["/pt-BR/breads?item=ciabatta", "/pt-BR/products?item=ciabatta"],
  ["/pt-BR/charts?topic=losses", "/pt-BR/results?topic=losses"],
  ["/en/charts?topic=earnings", "/en/results?topic=margin"],
] as const) {
  test(`the old address ${before} leads to ${now}`, async ({ request }) => {
    const response = await request.get(before, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers()["location"]).toBe(now);
  });
}

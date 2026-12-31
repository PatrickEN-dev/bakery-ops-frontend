import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { answerCountQuestion, cancelPurchase, confirmStep, countStock, openArrival, openEditor, type } from "./steps";

const screens = [
  { path: "/en", title: "Home", answer: "6,972 breads and 40 pizzas to bake" },
  { path: "/en/orders", title: "Orders", answer: "9 customers ordered 6,972 breads and 40 pizzas" },
  { path: "/en/orders/special-orders", title: "Special orders", answer: "Not enough chicken breast for Saturday" },
  { path: "/en/production", title: "Production", answer: "Pick the ingredients" },
  { path: "/en/production/next-nights", title: "Next nights", answer: "Saturday is the busiest night" },
  {
    path: "/en/production/past-nights",
    title: "Past nights",
    answer: "Someone got less bread in 3 of the last 14 nights",
  },
  { path: "/en/inventory", title: "Inventory", answer: "Buy chicken breast" },
  { path: "/en/results", title: "Results", answer: /^Sales are \d+% below the 7 days before$/ },
  { path: "/en/products", title: "Recipes and prices", answer: "Chicken coxinha has the lowest margin" },
  { path: "/en/spreadsheets", title: "Import and export", answer: "Import a spreadsheet" },
  { path: "/pt-BR", title: "Início", answer: "6.972 pães e 40 pizzas para assar" },
  { path: "/pt-BR/orders", title: "Pedidos", answer: "9 clientes pediram 6.972 pães e 40 pizzas" },
  { path: "/pt-BR/orders/special-orders", title: "Encomendas", answer: "Falta peito de frango para sábado" },
  { path: "/pt-BR/production", title: "Produção", answer: "Separar os ingredientes" },
  { path: "/pt-BR/production/next-nights", title: "Próximas noites", answer: "Sábado é a noite mais pesada" },
  {
    path: "/pt-BR/production/past-nights",
    title: "Noites anteriores",
    answer: "Faltou pão em 3 das últimas 14 noites",
  },
  { path: "/pt-BR/inventory", title: "Estoque", answer: "Comprar peito de frango" },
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

test("a closed night is accessible and its path fits the window", async ({ page }) => {
  await page.goto("/pt-BR/production");
  for (const step of ["Confirmar separação", "Confirmar produção", "Confirmar e fechar a noite"]) {
    await confirmStep(page, step);
  }
  await expect(page.getByRole("heading", { name: "Noite fechada, nenhum carro anotado" })).toBeFocused();
  await expect(page.getByRole("list", { name: "Caminho da noite" }).getByRole("listitem")).toHaveCount(5);
  await expectAccessible(page);
  for (const width of [NARROWEST_PHONE, SMALLEST_SIDE_BY_SIDE]) {
    await page.setViewportSize({ width, height: 800 });
    await expectNoSidewaysScroll(page);
  }
});

const editors = [
  { path: "/en/orders", row: "Supermercado Arco do Vale", field: "Arco do Vale, French roll" },
  { path: "/en/orders/special-orders", row: "Marta Luneta", field: "Units of Chicken coxinha" },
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

test("the question about a count and the purchases to make are accessible and fit the window", async ({ page }) => {
  await page.goto("/en/inventory");
  await countStock(page, "Wheat flour", "40");
  await expect(page.getByRole("dialog", { name: "Is this difference right?" })).toBeVisible();
  await expectAccessible(page);
  await answerCountQuestion(page, "Yes, it is 40 kg");
  await cancelPurchase(page, "fresh yeast");
  await expect(page.getByRole("button", { name: "I bought it" })).toHaveCount(3);
  await expectAccessible(page);
  await page.setViewportSize({ width: NARROWEST_PHONE, height: 800 });
  await expectNoSidewaysScroll(page);
});

test("the panel of an arrival and its question are accessible and fit the window", async ({ page }) => {
  await page.goto("/en/inventory");
  const arrival = await openArrival(page, "fresh yeast");
  await type(arrival.getByLabel("Packs of Fresh yeast", { exact: true }), "3");
  await type(arrival.getByLabel(/^Price on the invoice/), "1800");
  await expectAccessible(page);
  await page.setViewportSize({ width: NARROWEST_PHONE, height: 800 });
  await expectNoSidewaysScroll(page);
  const expiry = await arrival.getByLabel(/^Expiry/).boundingBox();
  expect(expiry?.width).toBeGreaterThanOrEqual(150);
  await arrival.getByRole("button", { name: "Confirm arrival" }).press("Enter");
  await expect(page.getByRole("dialog", { name: "Are these 2 differences right?" })).toBeVisible();
  await expectAccessible(page);
});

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

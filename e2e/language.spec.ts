import type { Cookie, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { isPhone, openEditor, openOrdersByProduct, type } from "./steps";

for (const [acceptLanguage, destination] of [
  ["pt-BR,pt;q=0.9,en;q=0.8", "/pt-BR"],
  ["en-US,en;q=0.9,pt;q=0.8", "/en"],
  ["en;q=0.5, pt;q=0.9", "/pt-BR"],
  ["fr, pt-PT;q=0.8, en;q=0.7", "/pt-BR"],
  ["fr, de;q=0.8", "/en"],
  ["pt;q=0, fr", "/en"],
] as const) {
  test(`a browser that asks for "${acceptLanguage}" opens ${destination}`, async ({ request }) => {
    const answer = await request.get("/", { headers: { "accept-language": acceptLanguage }, maxRedirects: 0 });
    expect(answer.status()).toBe(307);
    expect(answer.headers()["location"]).toBe(destination);
  });
}

for (const { browserLocale, home, menu, button, chosenHome } of [
  { browserLocale: "pt-BR", home: "/pt-BR", menu: "Mais", button: "English", chosenHome: "/en" },
  { browserLocale: "en-US", home: "/en", menu: "More", button: "Português", chosenHome: "/pt-BR" },
]) {
  test.describe(`a visitor in ${browserLocale}`, () => {
    test.use({ locale: browserLocale });

    test("finds the chosen language again in the next visits", async ({ page, context }) => {
      await page.goto("/");
      await expect(page).toHaveURL(home);
      if (isPhone(page)) await page.getByRole("button", { name: menu, exact: true }).press("Enter");
      await page.getByRole("link", { name: button }).click();
      await expect(page).toHaveURL(chosenHome);

      await expect.poll(async () => daysKept(await context.cookies())).toBeGreaterThan(364);

      await page.goto("/");
      await expect(page).toHaveURL(chosenHome);
    });

    test("keeps the language of the browser after opening a link in another one", async ({ page }) => {
      await page.goto(`${chosenHome}/orders`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.goto("/");
      await expect(page).toHaveURL(home);
    });
  });
}

test("a choice made before the page is ready is remembered", async ({ page, context }) => {
  test.skip(isPhone(page), "the menu of phones only opens when the page is ready");
  const letScriptsIn = await holdScripts(page);
  await page.goto("/pt-BR", { waitUntil: "commit" });
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL("/en");
  await expect.poll(async () => daysKept(await context.cookies())).toBeGreaterThan(364);
  letScriptsIn();
});

test("a press that lasts while the page gets ready still changes the language", async ({ page }) => {
  test.skip(isPhone(page), "the menu of phones only opens when the page is ready");
  const letScriptsIn = await holdScripts(page);
  await page.goto("/pt-BR/orders?by=product", { waitUntil: "commit" });
  await page.getByRole("link", { name: "English" }).hover();
  await page.mouse.down();
  letScriptsIn();
  await expect(page.getByRole("radio").first()).toBeAttached();
  await page.mouse.up();
  await expect(page).toHaveURL("/en/orders?by=product");
});

test("only the language link of the site tells the server about a choice", async ({ request, baseURL }) => {
  for (const [referer, isChoice] of [
    [`${baseURL}/pt-BR`, true],
    ["https://elsewhere.example/", false],
    ["not an address", false],
    ["", false],
  ] as const) {
    const answer = await request.get("/en", { headers: { referer } });
    expect("set-cookie" in answer.headers(), referer).toBe(isChoice);
  }
});

test("a change of language that was cancelled is not remembered", async ({ page, context }) => {
  test.skip(isPhone(page), "the panel covers the menu on phones");
  await openOrdersByProduct(page);
  const editor = await openEditor(page, "French roll");
  await type(editor.getByLabel("Arco do Vale, French roll", { exact: true }), "1000");
  const question = page.getByRole("dialog", { name: "Save the changes?" });

  await page.getByRole("link", { name: "Português" }).click();
  await question.getByRole("button", { name: "Keep editing" }).click();
  expect(await context.cookies()).toEqual([]);

  await page.getByRole("link", { name: "Português" }).click();
  await question.getByRole("button", { name: "Discard" }).click();
  await expect(page).toHaveURL(/\/pt-BR\/orders/);
  await expect
    .poll(() => context.cookies())
    .toMatchObject([{ name: "chosen-language", value: "pt-BR" }]);
});

async function holdScripts(page: Page): Promise<() => void> {
  let letScriptsIn = () => {};
  const mayEnter = new Promise<void>((resolve) => {
    letScriptsIn = resolve;
  });
  await page.route("**/*.js*", async (route) => {
    await mayEnter;
    await route.continue();
  });
  return () => letScriptsIn();
}

function daysKept([cookie]: Cookie[]): number {
  return ((cookie?.expires ?? 0) - Date.now() / 1000) / 86_400;
}

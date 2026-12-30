import { expect, test } from "./fixtures";

const unknownAddresses = {
  "/en/not-found": ["/en/a-1", "/en/production/b-2", "/fr/production", "/icon.svg-3", "/_next/d-4"],
  "/pt-BR/not-found": ["/pt-BR/a-1", "/pt-BR/b/2/c"],
  "/_next/static/a-1.js": ["/_next/static/b-2.js", "/_next/static/chunks/c-3.js"],
};

for (const [stored, addresses] of Object.entries(unknownAddresses)) {
  test(`unknown addresses reuse the page stored for ${stored}`, async ({ request }) => {
    const etag = (await request.get(stored)).headers()["etag"];
    expect(etag).toBeTruthy();
    for (const address of addresses) {
      const response = await request.get(address);
      expect(response.status(), address).toBe(404);
      expect(response.headers()["etag"], address).toBe(etag);
    }
  });
}

test("every answer carries the security headers", async ({ request }) => {
  for (const address of ["/", "/en", "/en/production/next-nights", "/en/a-1", "/icon.svg"]) {
    const headers = (await request.get(address, { maxRedirects: 0 })).headers();
    expect(headers["content-security-policy"], address).toContain("default-src 'none'");
    expect(headers["content-security-policy"], address).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"], address).toBe("nosniff");
    expect(headers["referrer-policy"], address).toBe("no-referrer");
    expect(headers["x-powered-by"], address).toBeUndefined();
  }
});

test("the image optimiser is off", async ({ request }) => {
  const response = await request.get("/_next/image?url=%2Ficon.svg&w=640&q=75");
  expect(response.status()).toBe(404);
});

for (const home of ["/en", "/pt-BR"]) {
  test(`every screen in the navigation of ${home} opens without a console message`, async ({ page }) => {
    await page.goto(home);
    const addresses = await page
      .locator("header nav a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
    expect(addresses).toContain(`${home}/results`);
    for (const address of addresses) {
      const response = await page.goto(address);
      expect(response?.status(), address).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText(/^(Loading|Carregando)/)).toHaveCount(0);
    }
  });
}

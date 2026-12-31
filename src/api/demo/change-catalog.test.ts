import { beforeEach, describe, expect, it } from "vitest";
import type { ApiErrorCode } from "@/api/api-error";
import type { BakeryApi } from "@/api/bakery-api";
import { addDays } from "@/domain/calendar";
import { findById, type Ingredient, type Product } from "@/domain/catalog";
import {
  undoOfCatalogChange,
  type AllergenChange,
  type CatalogChange,
  type ShelfLifeChange,
} from "@/domain/catalog-change";
import { recipeCost } from "@/domain/costing";
import { catalogOfNight, gramsOf, pickingList, unitsOf } from "@/domain/production-run";
import type { SpecialOrder } from "@/domain/special-order";
import type { Language } from "@/i18n/languages";
import { createDemoApi } from "./demo-api";
import { setValues } from "./test-changes";

const productionDate = "2026-08-12";

const beef: Ingredient = {
  id: "beef",
  name: "Carne moída",
  supplierId: "butcher",
  packKind: "box",
  packGrams: 5_000,
  packPriceCents: 16_000,
  pricedOn: productionDate,
};

const pie: Product = {
  id: "pie",
  name: "Esfiha de carne",
  kind: "savory",
  bakedGrams: 80,
  salePriceCents: 450,
  orderStep: 50,
  recipe: {
    yieldUnits: 40,
    waterGrams: 600,
    items: [
      { ingredientId: "wheat-flour", grams: 1_000 },
      { ingredientId: "beef", grams: 2_000 },
    ],
  },
};

const creation = {
  product: { before: null, after: pie },
  ingredients: [{ before: null, after: beef }],
} satisfies CatalogChange;

const failure = (code: ApiErrorCode) => expect.objectContaining({ code });

let api: BakeryApi;

beforeEach(() => {
  let saved: string | null = null;
  api = createDemoApi({
    openStorage: () => ({ getItem: () => saved, setItem: (_, value) => void (saved = value) }),
    now: () => new Date(`${productionDate}T12:00:00-03:00`),
  });
});

const change = (command: CatalogChange, language: Language = "pt-BR") =>
  api.changeCatalog({ productionDate, language, ...command });

async function productIn(language: Language, id: string): Promise<Product> {
  return findById((await api.getCatalog(language)).products, id);
}

async function changeProduct(id: string, edit: (product: Product) => Product, language: Language = "pt-BR") {
  const before = await productIn(language, id);
  const edited: CatalogChange = { product: { before, after: edit(before) }, ingredients: [] };
  await change(edited, language);
  return edited;
}

async function read() {
  const [english, portuguese, run, stock] = await Promise.all([
    api.getCatalog("en"),
    api.getCatalog("pt-BR"),
    api.getProductionRun(),
    api.getStock(),
  ]);
  return { english, portuguese, run, stock };
}

async function pickWhatTheRecipesAsk() {
  const { english, run } = await read();
  const picked = pickingList(run.orders, english);
  await api.confirmPicking({ productionDate, picked });
  return picked;
}

async function makeWhatWasOrdered() {
  const { english, run } = await read();
  const produced = catalogOfNight(run, english).products.map(({ id: productId }) => ({
    productId,
    units: unitsOf(run.orders, productId),
  }));
  await api.confirmProduction({ productionDate, produced });
}

describe("creating a product with a new ingredient", () => {
  it("shows both in the two languages, ready to be ordered and counted, and can be undone", async () => {
    const before = await read();
    await change(creation);
    const { english, portuguese, run, stock } = await read();
    for (const catalog of [english, portuguese]) {
      expect(catalog.products.at(-1)).toEqual(pie);
      expect(catalog.ingredients.at(-1)).toEqual(beef);
    }
    expect(run.orders.filter(({ productId }) => productId === "pie")).toEqual(
      english.customers.map(({ id: customerId }) => ({ customerId, productId: "pie", units: 0, originalUnits: 0 })),
    );
    expect(stock.balances.at(-1)).toEqual({ ingredientId: "beef", grams: 0 });
    await change(undoOfCatalogChange(creation));
    expect(await read()).toEqual(before);
  });

  it("takes the new ingredient out of stock when the night is picked", async () => {
    await change(creation);
    await setValues(
      api,
      [{ kind: "stock", ingredientId: "beef" }, 10_000],
      [{ kind: "orders", customerId: "arco", productId: "pie" }, 100],
    );
    expect(gramsOf(await pickWhatTheRecipesAsk(), "beef")).toBe(5_000);
    expect(gramsOf((await api.getStock()).balances, "beef")).toBe(5_000);
  });

  it("changes its prices like those of any other", async () => {
    await change(creation);
    await setValues(
      api,
      [{ kind: "sale-prices", productId: "pie" }, 500],
      [{ kind: "pack-prices", ingredientId: "beef" }, 17_000],
    );
    const { products, ingredients } = await api.getCatalog("en");
    expect(findById(products, "pie").salePriceCents).toBe(500);
    expect(findById(ingredients, "beef").packPriceCents).toBe(17_000);
  });

  it.each<[string, CatalogChange, ApiErrorCode]>([
    [
      "a name with other accents",
      { ...creation, product: { before: null, after: { ...pie, name: "PAO-FRANCES" } } },
      "name-taken",
    ],
    [
      "a name of the other language",
      { ...creation, product: { before: null, after: { ...pie, name: "French roll" } } },
      "name-taken",
    ],
    [
      "an ingredient that exists",
      { ...creation, ingredients: [{ before: null, after: { ...beef, name: "sal" } }] },
      "name-taken",
    ],
    ["an ingredient nobody knows", { ...creation, ingredients: [] }, "unknown-item"],
    [
      "the same ingredient twice",
      { ...creation, ingredients: [...creation.ingredients, ...creation.ingredients] },
      "unknown-item",
    ],
    [
      "an unknown supplier",
      { ...creation, ingredients: [{ before: null, after: { ...beef, supplierId: "nobody" } }] },
      "unknown-item",
    ],
    ["no price", { ...creation, product: { before: null, after: { ...pie, salePriceCents: 0 } } }, "incomplete-item"],
    [
      "a broken weight",
      { ...creation, product: { before: null, after: { ...pie, bakedGrams: 80.5 } } },
      "invalid-number",
    ],
  ])("is refused with %s, and changes nothing", async (_, command, code) => {
    const before = await read();
    await expect(change(command)).rejects.toEqual(failure(code));
    expect(await read()).toEqual(before);
  });
});

describe("changing a product", () => {
  it("keeps the names of both languages, and undo brings back a name that was changed", async () => {
    const { name } = await productIn("en", "french-roll");
    const cheaper = await changeProduct("french-roll", (product) => ({ ...product, salePriceCents: 50 }));
    expect(await productIn("en", "french-roll")).toMatchObject({ name, salePriceCents: 50 });
    await change(undoOfCatalogChange(cheaper));
    const renamed = await changeProduct("french-roll", (product) => ({ ...product, name: "Pãozinho" }));
    expect(await productIn("en", "french-roll")).toMatchObject({ name: "Pãozinho", salePriceCents: 58 });
    await change(undoOfCatalogChange(renamed));
    expect(await productIn("en", "french-roll")).toMatchObject({ name });
    expect(await productIn("pt-BR", "french-roll")).toMatchObject({ name: "Pão francês" });
  });

  it("refuses an old value, also when only the recipe is another one", async () => {
    const edited = await changeProduct("brigadeiro", (product) => ({
      ...product,
      recipe: { ...product.recipe, yieldUnits: 90 },
    }));
    await expect(change(edited)).rejects.toEqual(failure("stale-values"));
  });

  it("never rewrites what was sold before", async () => {
    const history = await api.getHistory();
    await changeProduct("french-roll", (product) => ({
      ...product,
      salePriceCents: 99,
      recipe: { ...product.recipe, yieldUnits: 700 },
    }));
    expect(await api.getHistory()).toEqual(history);
  });
});

describe("a night that was already picked", () => {
  const halveTheYield = (product: Product) => ({
    ...product,
    recipe: { ...product.recipe, yieldUnits: product.recipe.yieldUnits / 2 },
  });

  it("is made with the recipes it was picked with", async () => {
    await pickWhatTheRecipesAsk();
    const { products, ingredients } = await api.getCatalog("en");
    const costBefore = recipeCost(findById(products, "french-roll"), ingredients).unitCostCents;
    await changeProduct("french-roll", halveTheYield);
    await makeWhatWasOrdered();
    const run = await api.getProductionRun();
    const rolls = "produced" in run && run.produced.find(({ productId }) => productId === "french-roll");
    expect(rolls).toMatchObject({ unitCostCents: costBefore });
    expect(run).toMatchObject({ extraUse: [] });
  });

  it("does not make what was created later, until it is reopened", async () => {
    await pickWhatTheRecipesAsk();
    await change(creation);
    await makeWhatWasOrdered();
    const canBeOrdered = async () =>
      (await api.getProductionRun()).orders.some((order) => order.productId === "pie" && order.customerId === "arco");
    expect(await canBeOrdered()).toBe(false);
    await api.reopenLastStep({ productionDate });
    await api.reopenLastStep({ productionDate });
    expect(await canBeOrdered()).toBe(true);
    expect(gramsOf(await pickWhatTheRecipesAsk(), "beef")).toBe(0);
  });
});

describe("removing a product", () => {
  const removal = undoOfCatalogChange(creation);

  it("refuses one that was already sold", async () => {
    const before = await productIn("pt-BR", "brigadeiro");
    await expect(change({ product: { before, after: null }, ingredients: [] })).rejects.toEqual(failure("item-in-use"));
  });

  it("refuses one that is in an order, and accepts it once the order is gone", async () => {
    const order = { kind: "orders", customerId: "arco", productId: "pie" } as const;
    await change(creation);
    await setValues(api, [order, 50]);
    await expect(change(removal)).rejects.toEqual(failure("item-in-use"));
    await setValues(api, [order, 0]);
    await change(removal);
    expect((await api.getCatalog("en")).products.map(({ id }) => id)).not.toContain("pie");
  });

  it("refuses one that is in a special order, and accepts it once the special order is gone", async () => {
    const party: SpecialOrder = {
      id: "party",
      customerName: "Clube Vento Sul",
      deliveryDate: "2026-08-18",
      items: [{ productId: "pie", units: 200 }],
    };
    await change(creation);
    await api.saveSpecialOrder({ productionDate, before: null, after: party });
    await expect(change(removal)).rejects.toEqual(failure("item-in-use"));
    await api.saveSpecialOrder({ productionDate, before: party, after: null });
    await change(removal);
    expect((await api.getCatalog("en")).products.map(({ id }) => id)).not.toContain("pie");
  });

  it("accepts one whose special order was emptied in the orders of the night, and the night can still be made", async () => {
    const tonight = { id: "party", customerName: "Clube Vento Sul", deliveryDate: "2026-08-13" };
    await change(creation);
    await api.saveSpecialOrder({
      productionDate,
      before: null,
      after: { ...tonight, items: [{ productId: "pie", units: 200 }] },
    });
    await setValues(api, [{ kind: "orders", customerId: "party", productId: "pie" }, 0]);
    await change(removal);
    await pickWhatTheRecipesAsk();
    await makeWhatWasOrdered();
    expect(await api.getProductionRun()).toMatchObject({ stage: "produced", extraUse: [] });
  });

  it("does not bring back a purchase of an ingredient that is gone", async () => {
    await change(creation);
    const purchaseId = await api.placePurchase({ supplierId: "butcher", items: [{ ingredientId: "beef", packs: 1 }] });
    await expect(change(removal)).rejects.toEqual(failure("item-in-use"));
    await api.cancelPurchase(purchaseId);
    await change(removal);
    await expect(api.restorePurchase(purchaseId)).rejects.toEqual(failure("unknown-item"));
  });
});

describe("correcting an ingredient", () => {
  const ingredientIn = async (id: string, language: Language = "en") =>
    findById((await api.getCatalog(language)).ingredients, id);

  async function changeIngredient(id: string, edit: Partial<Ingredient>, language: Language = "en") {
    const before = await ingredientIn(id, language);
    return change({ ingredients: [{ before, after: { ...before, ...edit } }] }, language);
  }

  it("creates one that no recipe has yet", async () => {
    await change({ ingredients: creation.ingredients });
    expect((await api.getCatalog("en")).ingredients.at(-1)).toEqual(beef);
  });

  it("corrects the name and the pack in the two languages, and undo brings both back", async () => {
    const before = await read();
    const renamed = await changeIngredient("salt", { name: "Sal marinho", packKind: "box" }, "pt-BR");
    expect(await ingredientIn("salt")).toMatchObject({ name: "Sal marinho", packKind: "box" });
    await change(undoOfCatalogChange(renamed), "pt-BR");
    expect(await read()).toEqual(before);
  });

  it("values what is missing at the price from before a new price, and undo takes both back", async () => {
    const { balances } = await api.getStock();
    const from = balances.find(({ ingredientId }) => ingredientId === "salt")?.grams ?? 0;
    const { packPriceCents, packGrams } = await ingredientIn("salt");
    const count = { kind: "stock", ingredientId: "salt" } as const;
    const price = { kind: "pack-prices", ingredientId: "salt" } as const;
    await api.applyChanges({
      productionDate,
      changes: [
        { target: count, from, to: from - 1_000, reason: "spoiled" },
        { target: price, from: packPriceCents, to: packPriceCents * 2 },
      ],
    });
    const lossCents = Math.round((packPriceCents * 1_000) / packGrams);
    expect((await api.getStoreroomLosses()).at(-1)).toMatchObject({ ingredientId: "salt", lossCents });
    await api.applyChanges({
      productionDate,
      changes: [
        { target: count, from: from - 1_000, to: from },
        { target: price, from: packPriceCents * 2, to: packPriceCents },
      ],
    });
    const { movements } = await api.getStock();
    expect(movements[0]).toMatchObject({ grams: 1_000, valueCents: lossCents });
  });

  it("refuses another weight for the pack while a purchase is on the way, and accepts it without the purchase", async () => {
    const [onTheWay] = (await api.getStock()).openPurchases;
    await expect(changeIngredient("fresh-yeast", { packGrams: 5_000 })).rejects.toEqual(failure("pack-on-the-way"));
    await changeIngredient("fresh-yeast", { name: "Yeast" });
    await api.cancelPurchase(onTheWay?.id ?? "");
    await changeIngredient("fresh-yeast", { packGrams: 5_000 });
    await expect(api.restorePurchase(onTheWay?.id ?? "")).rejects.toEqual(failure("purchase-not-found"));
  });

  it("no longer undoes a delivery that came in packs of another weight", async () => {
    const purchaseId = await api.placePurchase({
      supplierId: "butcher",
      items: [{ ingredientId: "chicken", packs: 1 }],
    });
    await api.receivePurchase({ purchaseId, items: [{ ingredientId: "chicken", packs: 1, packPriceCents: 36_000 }] });
    await changeIngredient("chicken", { packGrams: 10_000 });
    expect(gramsOf((await api.getStock()).balances, "chicken")).toBe(20_000);
    await expect(api.undoReceipt(purchaseId)).rejects.toEqual(failure("receipt-used"));
  });

  it("keeps the cost of a night that was picked with the pack of before", async () => {
    await pickWhatTheRecipesAsk();
    const { products, ingredients } = await api.getCatalog("en");
    const { unitCostCents } = recipeCost(findById(products, "french-roll"), ingredients);
    await changeIngredient("wheat-flour", { packGrams: 5_000 });
    await makeWhatWasOrdered();
    const run = await api.getProductionRun();
    const rolls = "produced" in run && run.produced.find(({ productId }) => productId === "french-roll");
    expect(rolls).toMatchObject({ unitCostCents });
  });

  it("dates a new price or a confirmed one, and undo brings the date back", async () => {
    const { pricedOn } = await ingredientIn("salt");
    expect(pricedOn && pricedOn < productionDate).toBe(true);
    await changeIngredient("salt", { name: "Fine salt" });
    expect(await ingredientIn("salt")).toMatchObject({ pricedOn });
    const confirmed = await changeIngredient("salt", { pricedOn: undefined });
    expect(await ingredientIn("salt")).toMatchObject({ pricedOn: productionDate });
    await change(undoOfCatalogChange(confirmed), "en");
    expect(await ingredientIn("salt")).toMatchObject({ pricedOn });
    await setValues(api, [{ kind: "pack-prices", ingredientId: "salt" }, 4_100]);
    expect(await ingredientIn("salt")).toMatchObject({ pricedOn: productionDate });
  });

  it.each<[string, Partial<Ingredient>, ApiErrorCode]>([
    ["no weight", { packGrams: 0 }, "incomplete-item"],
    ["the name of another one", { name: "açucar cristal" }, "name-taken"],
    ["a price of tomorrow", { pricedOn: addDays(productionDate, 1) }, "invalid-number"],
  ])("is refused with %s", async (_, edit, code) => {
    const before = await read();
    await expect(changeIngredient("salt", edit)).rejects.toEqual(failure(code));
    expect(await read()).toEqual(before);
  });
});

describe("what goes on the label", () => {
  const marked = { ingredientId: "salt", before: [], after: ["fish"] } satisfies AllergenChange;
  const longer = { productId: "brigadeiro", before: 7, after: 10 } satisfies ShelfLifeChange;

  it("changes the allergens of an ingredient and the days of a product, and undoes both", async () => {
    const before = await api.getPlant();
    const stored = await change({ allergens: [marked], shelfLives: [longer] });
    const { allergens, shelfLifeDays } = await api.getPlant();
    expect(allergens).toEqual({ ...before.allergens, salt: ["fish"] });
    expect(shelfLifeDays).toEqual({ ...before.shelfLifeDays, brigadeiro: 10 });
    await change(undoOfCatalogChange(stored));
    expect(await api.getPlant()).toEqual(before);
  });

  it("marks a new ingredient, and undo leaves nothing behind", async () => {
    const before = await api.getPlant();
    const stored = await change({
      ingredients: creation.ingredients,
      allergens: [{ ingredientId: "beef", before: null, after: [] }],
    });
    expect((await api.getPlant()).allergens).toMatchObject({ beef: [] });
    await change(undoOfCatalogChange(stored));
    expect(await api.getPlant()).toEqual(before);
  });

  it.each<[string, CatalogChange, ApiErrorCode]>([
    ["what somebody else changed", { allergens: [{ ...marked, before: ["egg"] }] }, "stale-values"],
    ["an ingredient nobody knows", { allergens: [{ ingredientId: "beef", before: null, after: [] }] }, "unknown-item"],
    ["the same allergen twice", { allergens: [{ ...marked, after: ["fish", "fish"] }] }, "unknown-item"],
    ["a product nobody knows", { shelfLives: [{ productId: "pie", before: null, after: 3 }] }, "unknown-item"],
    ["no day at all", { shelfLives: [{ ...longer, after: 0 }] }, "invalid-number"],
    ["more than a year", { shelfLives: [{ ...longer, after: 366 }] }, "invalid-number"],
  ])("refuses %s", async (_, command, code) => {
    const before = await api.getPlant();
    await expect(change(command)).rejects.toEqual(failure(code));
    expect(await api.getPlant()).toEqual(before);
  });
});

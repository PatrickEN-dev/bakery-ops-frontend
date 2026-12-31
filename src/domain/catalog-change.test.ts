import { describe, expect, it } from "vitest";
import type { Ingredient, Product } from "./catalog";
import {
  isIngredientUsed,
  isProductUsed,
  refusalOf,
  replaceItem,
  specialOrdersOf,
  undoOfCatalogChange,
  type CatalogChange,
  type CatalogUse,
} from "./catalog-change";
import type { ProductionRun } from "./production-run";
import type { SpecialOrder } from "./special-order";
import type { StockMovement } from "./stock";
import { nightOn } from "./test-night";

const productOf = (id: string, ...ingredientIds: string[]): Product => ({
  id,
  name: id,
  kind: "savory",
  bakedGrams: 50,
  salePriceCents: 100,
  orderStep: 50,
  recipe: { yieldUnits: 100, waterGrams: 0, items: ingredientIds.map((ingredientId) => ({ ingredientId, grams: 10 })) },
});

const ingredientOf = (id: string): Ingredient => ({
  id,
  name: id,
  supplierId: "mill",
  packKind: "sack",
  packGrams: 1_000,
  packPriceCents: 100,
});

const roll = productOf("roll", "flour");
const pie = productOf("pie", "flour", "beef");
const flour = ingredientOf("flour");
const beef = ingredientOf("beef");
const order = { customerId: "moon", productId: "pie", units: 0, originalUnits: 0 };
const open: ProductionRun = { ...nightOn("2027-03-10"), stage: "open", orders: [order] };
const use: CatalogUse = {
  catalog: { products: [roll, pie], ingredients: [flour, beef], suppliers: [], customers: [] },
  run: open,
  planAdjustments: [],
  specialOrders: [],
  stock: { balances: [{ ingredientId: "beef", grams: 0 }], openPurchases: [], receipts: [], movements: [] },
  history: [],
  plant: { allergens: { beef: [] }, shelfLifeDays: { roll: 3 } },
};
const party: SpecialOrder = {
  id: "party",
  customerName: "Lantern Party",
  deliveryDate: "2027-04-01",
  items: [{ productId: "pie", units: 50 }],
};
const pickedWith = (product: Product): ProductionRun => ({
  ...open,
  stage: "picked",
  picked: [],
  recipes: [{ productId: product.id, recipe: product.recipe }],
});
const made: StockMovement = {
  id: "movement-1",
  occurredAt: "2027-03-10T12:00:00Z",
  kind: "production",
  productId: "pie",
  units: 100,
  valueCents: 4_000,
};
const counted: StockMovement = { ...made, kind: "count", ingredientId: "beef", grams: 100 };

const creation: CatalogChange = {
  product: { before: null, after: pie },
  ingredients: [{ before: null, after: beef }],
};
const removal = undoOfCatalogChange(creation);

describe("undoOfCatalogChange", () => {
  it("exchanges what was there and what was saved, and twice changes nothing", () => {
    expect(removal).toEqual({ product: { before: pie, after: null }, ingredients: [{ before: beef, after: null }] });
    expect(undoOfCatalogChange(removal)).toEqual(creation);
  });
});

describe("refusalOf", () => {
  const cheaper = { ...pie, salePriceCents: 90 };

  it("accepts a change of what is still there", () => {
    expect(refusalOf({ product: { before: pie, after: cheaper }, ingredients: [] }, use)).toBeNull();
    expect(refusalOf(removal, use)).toBeNull();
    expect(
      refusalOf({ ...creation, product: { before: null, after: productOf("cake") }, ingredients: [] }, use),
    ).toBeNull();
  });

  it("does not depend on the order in which the properties were written", () => {
    const { recipe, ...others } = pie;
    expect(refusalOf({ product: { before: { recipe, ...others }, after: cheaper }, ingredients: [] }, use)).toBeNull();
  });

  it.each<[string, CatalogChange]>([
    ["the price is another one", { product: { before: cheaper, after: pie }, ingredients: [] }],
    [
      "the recipe has another ingredient",
      { product: { before: productOf("pie", "flour"), after: pie }, ingredients: [] },
    ],
    ["the product already exists", { product: { before: null, after: pie }, ingredients: [] }],
    ["the product is gone", { product: { before: productOf("cake"), after: null }, ingredients: [] }],
    ["the new ingredient already exists", { ...creation, product: { before: null, after: productOf("cake", "beef") } }],
  ])("refuses an old value when %s", (_, change) => {
    expect(refusalOf(change, use)).toBe("stale-values");
  });

  const onTheWay = {
    id: "purchase-1",
    supplierId: "mill",
    placedAt: "2027-03-10T12:00:00Z",
    expectedOn: "2027-03-11",
    isRest: false,
    items: [{ ingredientId: "beef", packs: 1, packPriceCents: 100 }],
  };

  it("refuses another weight for a pack that is on the way, but not another name", () => {
    const waiting = { ...use, stock: { ...use.stock, openPurchases: [onTheWay] } };
    const corrected = (edit: Partial<Ingredient>) => ({ ingredients: [{ before: beef, after: { ...beef, ...edit } }] });
    expect(refusalOf(corrected({ packGrams: 500 }), waiting)).toBe("pack-on-the-way");
    expect(refusalOf(corrected({ name: "Ground beef" }), waiting)).toBeNull();
    expect(refusalOf(corrected({ packGrams: 500 }), use)).toBeNull();
  });

  it("compares what goes on the label with what is stored", () => {
    expect(refusalOf({ allergens: [{ ingredientId: "beef", before: [], after: ["fish"] }] }, use)).toBeNull();
    expect(refusalOf({ allergens: [{ ingredientId: "beef", before: null, after: ["fish"] }] }, use)).toBe(
      "stale-values",
    );
    expect(refusalOf({ shelfLives: [{ productId: "roll", before: 3, after: 4 }] }, use)).toBeNull();
    expect(refusalOf({ shelfLives: [{ productId: "pie", before: 3, after: 4 }] }, use)).toBe("stale-values");
  });

  it("refuses to remove a supplier that a purchase in the stock history names", () => {
    const supplier = { id: "butcher", name: "Butcher", leadDays: 1 };
    const known = { ...use, catalog: { ...use.catalog, suppliers: [supplier] } };
    const withoutIt = { suppliers: [{ before: supplier, after: null }] };
    const bought: StockMovement = { ...counted, kind: "purchase", supplierId: "butcher" };
    expect(refusalOf(withoutIt, known)).toBeNull();
    expect(refusalOf(withoutIt, { ...known, stock: { ...use.stock, movements: [bought] } })).toBe("item-in-use");
  });

  it("refuses to remove a product in use, or an ingredient that something else still uses", () => {
    expect(refusalOf(removal, { ...use, run: { ...open, orders: [{ ...order, units: 5 }] } })).toBe("item-in-use");
    const other = productOf("empanada", "beef");
    const catalog = { ...use.catalog, products: [...use.catalog.products, other] };
    expect(refusalOf(removal, { ...use, catalog })).toBe("item-in-use");
  });
});

describe("isProductUsed", () => {
  it("is false for a product that nobody ordered, planned, made or sold", () => {
    expect(isProductUsed(use, "pie")).toBe(false);
  });

  it.each<[string, Partial<CatalogUse>]>([
    ["is in an order of the night", { run: { ...open, orders: [{ ...order, units: 5 }] } }],
    ["was picked for the night", { run: pickedWith(pie) }],
    ["is in the plan", { planAdjustments: [{ deliveryDate: "2027-03-12", productId: "pie", units: 0 }] }],
    ["is in a special order of another night", { specialOrders: [party] }],
    ["was made", { stock: { ...use.stock, movements: [made] } }],
    [
      "was sold",
      {
        history: [
          {
            deliveryDate: "2027-03-09",
            productId: "pie",
            producedUnits: 10,
            unitCostCents: 40,
            salePriceCents: 100,
            sales: [],
          },
        ],
      },
    ],
  ])("is true when it %s", (_, part) => {
    expect(isProductUsed({ ...use, ...part }, "pie")).toBe(true);
    expect(isProductUsed({ ...use, ...part }, "roll")).toBe(false);
  });
});

describe("specialOrdersOf", () => {
  it("finds the special orders that have the product", () => {
    expect(specialOrdersOf("pie", [party])).toEqual([party]);
    expect(specialOrdersOf("roll", [party])).toEqual([]);
  });

  it("leaves out an order that was emptied in the orders of the night", () => {
    expect(specialOrdersOf("pie", [{ ...party, items: [{ productId: "pie", units: 0 }] }])).toEqual([]);
  });
});

describe("isIngredientUsed", () => {
  const unused: CatalogUse = { ...use, catalog: { ...use.catalog, products: [roll] } };
  const purchase = {
    id: "purchase-1",
    supplierId: "mill",
    placedAt: "2027-03-10T12:00:00Z",
    expectedOn: "2027-03-11",
    isRest: false,
    items: [{ ingredientId: "beef", packs: 1, packPriceCents: 100 }],
  };

  it("is false once no recipe has it and none of it ever arrived", () => {
    expect(isIngredientUsed(unused, "beef")).toBe(false);
  });

  it.each<[string, Partial<CatalogUse>]>([
    ["a recipe has it", { catalog: use.catalog }],
    ["the recipe of a night already picked has it", { run: pickedWith(pie) }],
    ["there is some in stock", { stock: { ...use.stock, balances: [{ ingredientId: "beef", grams: 10 }] } }],
    ["it is on the way", { stock: { ...use.stock, openPurchases: [purchase] } }],
    ["it was counted", { stock: { ...use.stock, movements: [counted] } }],
  ])("is true when %s", (_, part) => {
    expect(isIngredientUsed({ ...unused, ...part }, "beef")).toBe(true);
  });
});

describe("replaceItem", () => {
  const cheaper = { ...pie, salePriceCents: 90 };

  it.each([
    ["adds at the end", undefined, cheaper, [roll, pie, cheaper]],
    ["changes in the same place", "roll", cheaper, [cheaper, pie]],
    ["removes", "roll", null, [pie]],
  ])("%s", (_, id, after, expected) => {
    expect(replaceItem([roll, pie], id, after)).toEqual(expected);
  });
});

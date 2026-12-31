import { describe, expect, it } from "vitest";
import { currentValue, targetKey, undoOf, type CurrentData, type DataChange, type DataTarget } from "./data-change";
import { nightOn } from "./test-night";

const roll = {
  id: "roll",
  name: "Roll",
  kind: "bread" as const,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
};
const flour = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack",
  packGrams: 25_000,
  packPriceCents: 8_750,
} as const;

const data: CurrentData = {
  run: {
    ...nightOn("2027-03-10"),
    stage: "open",
    orders: [{ customerId: "moon", productId: "roll", units: 100, originalUnits: 90 }],
  },
  planAdjustments: [{ deliveryDate: "2027-03-12", productId: "roll", units: 0 }],
  balances: [{ ingredientId: "flour", grams: 12_345 }],
  history: [
    {
      deliveryDate: "2027-03-09",
      productId: "roll",
      producedUnits: 180,
      unitCostCents: 20,
      salePriceCents: 58,
      sales: [
        { customerId: "moon", dispatchedUnits: 100, soldUnits: 90 },
        { customerId: "sun", dispatchedUnits: 80, soldUnits: null },
      ],
    },
  ],
  catalog: { products: [roll], ingredients: [flour] },
};

const order: DataTarget = { kind: "orders", customerId: "moon", productId: "roll" };
const plan: DataTarget = { kind: "plan", deliveryDate: "2027-03-12", productId: "roll" };
const stock: DataTarget = { kind: "stock", ingredientId: "flour" };
const packPrice: DataTarget = { kind: "pack-prices", ingredientId: "flour" };
const salePrice: DataTarget = { kind: "sale-prices", productId: "roll" };
const sale: DataTarget = { kind: "sales", deliveryDate: "2027-03-09", customerId: "moon", productId: "roll" };

describe("currentValue", () => {
  it.each<[DataTarget, number, string]>([
    [order, 100, "orders/moon/roll"],
    [plan, 0, "plan/2027-03-12/roll"],
    [stock, 12_345, "stock/flour"],
    [packPrice, 8_750, "pack-prices/flour"],
    [salePrice, 58, "sale-prices/roll"],
    [sale, 90, "sales/2027-03-09/moon/roll"],
  ])("finds the number of %o", (target, value, key) => {
    expect(currentValue(data, target)).toBe(value);
    expect(targetKey(target)).toBe(key);
  });

  it("has no number for an item that does not exist, and null for a day without a typed plan or a sale without an answer", () => {
    const missing: DataTarget[] = [
      { ...order, customerId: "sun" },
      { ...stock, ingredientId: "sugar" },
      { ...packPrice, ingredientId: "sugar" },
      { ...salePrice, productId: "loaf" },
      { ...sale, deliveryDate: "2027-03-08" },
    ];
    expect(missing.map((target) => currentValue(data, target))).toEqual(missing.map(() => undefined));
    expect(currentValue(data, { ...plan, deliveryDate: "2027-03-13" })).toBeNull();
    expect(currentValue(data, { ...sale, customerId: "sun" })).toBeNull();
  });
});

describe("undoOf", () => {
  const applied: DataChange[] = [
    { target: order, from: 80, to: 100 },
    { target: plan, from: null, to: 0 },
    { target: stock, from: 10_000, to: 12_345 },
    { target: salePrice, from: 60, to: 58 },
  ];

  it("turns every change around, also a plan that goes back to the average", () => {
    expect(undoOf(applied, data)).toEqual({
      changes: [
        { target: order, from: 100, to: 80 },
        { target: plan, from: 0, to: null },
        { target: stock, from: 12_345, to: 10_000 },
        { target: salePrice, from: 58, to: 60 },
      ],
      keptCount: 0,
      lockedCount: 0,
    });
  });

  it("keeps and counts what changed later", () => {
    const later = { ...data, balances: [{ ingredientId: "flour", grams: 9_000 }], planAdjustments: [] };
    const { changes, keptCount } = undoOf(applied, later);
    expect(changes.map(({ target }) => target)).toEqual([order, salePrice]);
    expect(keptCount).toBe(2);
  });

  it("tells the orders that are locked by the picking from what changed later", () => {
    const { productionDate, deliveryDates, orders } = data.run;
    const night = { productionDate, deliveryDates, orders };
    const picked = { ...data, run: { ...night, stage: "picked" as const, picked: [], recipes: [] } };
    const { changes, keptCount, lockedCount } = undoOf(applied, picked);
    expect(changes.map(({ target }) => target)).toEqual([plan, stock, salePrice]);
    expect({ keptCount, lockedCount }).toEqual({ keptCount: 0, lockedCount: 1 });
  });
});

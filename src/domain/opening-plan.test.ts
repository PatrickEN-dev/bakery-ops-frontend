import { describe, expect, it } from "vitest";
import type { Product, ProductKind } from "./catalog";
import { planAgainstOrders } from "./opening-plan";

const product = (id: string, kind: ProductKind): Product => ({
  id,
  name: id,
  kind,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
});
const products = [product("roll", "bread"), product("pizza", "pizza")];

function compare(plannedUnits: number, orderedUnits: number, isByHand = false) {
  const line = (productId: string, units: number) => ({ customerId: "a", productId, units, originalUnits: units });
  const quantities = [
    { productId: "roll", units: plannedUnits },
    { productId: "pizza", units: 500 },
  ];
  const plan = { quantities, isByHand };
  return planAgainstOrders(plan, { orders: [line("roll", orderedUnits), line("pizza", 40)] }, products);
}

describe("planAgainstOrders", () => {
  it("has nothing to say when the orders are near the average, pizzas aside", () => {
    expect(compare(1_000, 1_000)).toBeNull();
    expect(compare(1_000, 1_149)).toBeNull();
  });

  it("compares them when the orders are far from the plan, up or down", () => {
    expect(compare(1_000, 1_150)).toEqual({ plannedUnits: 1_000, orderedUnits: 1_150 });
    expect(compare(1_000, 850)).toEqual({ plannedUnits: 1_000, orderedUnits: 850 });
  });

  it("always compares a plan made by hand", () => {
    expect(compare(1_000, 1_000, true)).toEqual({ plannedUnits: 1_000, orderedUnits: 1_000 });
  });

  it("leaves out a product that was deleted after the night opened", () => {
    const quantities = [
      { productId: "roll", units: 1_000 },
      { productId: "deleted", units: 50 },
    ];
    const orders = [{ customerId: "a", productId: "roll", units: 2_000, originalUnits: 2_000 }];
    expect(planAgainstOrders({ quantities, isByHand: false }, { orders }, products)).toEqual({
      plannedUnits: 1_000,
      orderedUnits: 2_000,
    });
  });

  it("does not divide by a plan of nothing", () => {
    expect(compare(0, 100)).toBeNull();
  });
});

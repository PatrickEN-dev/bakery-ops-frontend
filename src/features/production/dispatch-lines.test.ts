import { describe, expect, it } from "vitest";
import { dispatchLines } from "./dispatch-lines";

const roll = {
  id: "roll",
  name: "Roll",
  kind: "bread" as const,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 100, waterGrams: 0, items: [] },
};
const customer = (id: string) => ({ id, name: id, shortName: id, segment: "supermarket" as const });
const catalog = { suppliers: [], ingredients: [], products: [roll], customers: [customer("arco"), customer("lua")] };
const order = { productId: "roll", originalUnits: 100 };

describe("dispatchLines", () => {
  it("starts with the orders and forgets a number typed for an order that was removed afterwards", () => {
    const orders = [
      { ...order, customerId: "arco", units: 100 },
      { ...order, customerId: "lua", units: 0 },
    ];
    const unitsWith = (typed: Record<string, number>) =>
      dispatchLines(orders, catalog, typed).map(({ units }) => units);
    expect(unitsWith({})).toEqual([100, 0]);
    expect(unitsWith({ "arco/roll": 80, "lua/roll": 90 })).toEqual([80, 0]);
  });
});

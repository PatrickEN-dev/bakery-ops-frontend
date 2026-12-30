import { describe, expect, it } from "vitest";
import type { Product, ProductKind } from "./catalog";
import type { ProductionRun } from "./production-run";
import {
  deliveryDatesToChoose,
  isOpenToChanges,
  isSameSpecialOrder,
  nightOf,
  problemsOf,
  salesValueCents,
  withSpecialOrders,
  type SpecialOrder,
} from "./special-order";

const product = (id: string, kind: ProductKind, salePriceCents: number): Product => ({
  id,
  name: id,
  kind,
  bakedGrams: 50,
  salePriceCents,
  orderStep: 10,
  recipe: { yieldUnits: 100, waterGrams: 0, items: [] },
});
const products = [product("roll", "bread", 58), product("pizza", "pizza", 2_200), product("sweet", "sweet", 120)];

const party: SpecialOrder = {
  id: "party",
  customerName: "Party",
  deliveryDate: "2026-08-15",
  items: [
    { productId: "sweet", units: 500 },
    { productId: "pizza", units: 30 },
  ],
};
const friday: ProductionRun = {
  productionDate: "2026-08-14",
  stage: "open",
  orders: [{ customerId: "market", productId: "roll", units: 90, originalUnits: 100 }],
};

describe("nightOf", () => {
  it.each([
    ["a Saturday on Friday", "2026-08-15", "2026-08-14"],
    ["a Monday on Saturday, because Sunday bakes nothing", "2026-08-17", "2026-08-15"],
    ["the day after Christmas on Christmas eve", "2026-12-26", "2026-12-24"],
  ])("makes an order for %s", (_, deliveryDate, night) => {
    expect(nightOf({ deliveryDate })).toBe(night);
  });
});

describe("deliveryDatesToChoose", () => {
  it("starts on the next day while the night is open, and on the first day of the next night after that", () => {
    const saturday = "2026-08-15";
    expect(deliveryDatesToChoose({ productionDate: saturday, stage: "open" })).toEqual({
      first: "2026-08-16",
      last: "2026-10-14",
    });
    expect(deliveryDatesToChoose({ productionDate: saturday, stage: "picked" }).first).toBe("2026-08-18");
  });
});

describe("isOpenToChanges", () => {
  it("locks only the orders of the night whose ingredients were picked", () => {
    expect(isOpenToChanges(party, friday)).toBe(true);
    expect(isOpenToChanges(party, { ...friday, stage: "picked" })).toBe(false);
    expect(isOpenToChanges({ ...party, deliveryDate: "2026-08-17" }, { ...friday, stage: "picked" })).toBe(true);
  });
});

describe("problemsOf", () => {
  it("finds nothing wrong in a complete order", () => {
    expect(problemsOf(party, friday)).toEqual([]);
  });

  it("names everything that is missing at once", () => {
    const empty = { id: "new", customerName: " ", deliveryDate: "", items: [] };
    expect(problemsOf(empty, friday)).toEqual(["no-name", "too-early", "no-product"]);
    const noUnits = { ...party, items: [{ productId: "pizza", units: 0 }] };
    expect(problemsOf(noUnits, friday)).toEqual(["no-product"]);
    expect(problemsOf({ ...party, deliveryDate: "2026-10-14" }, friday)).toEqual(["too-late"]);
  });
});

describe("isSameSpecialOrder", () => {
  it("compares what is written in the order, not the sequence of its products", () => {
    expect(isSameSpecialOrder(party, { ...party, items: party.items.toReversed() })).toBe(true);
    expect(isSameSpecialOrder(null, null)).toBe(true);
  });

  it.each<[string, SpecialOrder | null]>([
    ["nothing", null],
    ["another day", { ...party, deliveryDate: "2026-08-17" }],
    ["another name", { ...party, customerName: "Wedding" }],
    ["one product less", { ...party, items: party.items.slice(1) }],
    ["another quantity", { ...party, items: party.items.map((item) => ({ ...item, units: 1 })) }],
  ])("tells it from %s", (_, other) => {
    expect(isSameSpecialOrder(party, other)).toBe(false);
  });
});

it("adds up what the products sell for", () => {
  expect(salesValueCents(party.items, products)).toBe(500 * 120 + 30 * 2_200);
});

describe("withSpecialOrders", () => {
  const later = { ...party, id: "later", deliveryDate: "2026-08-17" };

  it("makes the orders of the night one more customer and leaves the others for their nights", () => {
    const line = { customerId: "party", originalUnits: 0, units: 0 };
    expect(withSpecialOrders(friday, [party, later], products).orders).toEqual([
      ...friday.orders,
      { ...line, productId: "roll" },
      { ...line, productId: "pizza", units: 30, originalUnits: 30 },
      { ...line, productId: "sweet", units: 500, originalUnits: 500 },
    ]);
  });

  it("does not repeat an order, and takes it out when it moves to another day", () => {
    const run = withSpecialOrders(friday, [party], products);
    expect(withSpecialOrders(run, [party], products)).toEqual(run);
    expect(withSpecialOrders(run, [{ ...party, deliveryDate: "2026-08-17" }], products)).toEqual(friday);
  });
});

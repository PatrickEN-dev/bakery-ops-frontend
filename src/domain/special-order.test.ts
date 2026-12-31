import { describe, expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import type { Customer, Product, ProductKind } from "./catalog";
import type { ProductionRun } from "./production-run";
import {
  deliveryDatesToChoose,
  isOpenToChanges,
  isSameSpecialOrder,
  linesOfSpecialOrder,
  nightOf,
  problemsOf,
  salesValueCents,
  withSpecialOrders,
  withUsualOrdersReplaced,
  type SpecialOrder,
} from "./special-order";
import { nightOn } from "./test-night";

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
  ...nightOn("2026-08-14"),
  stage: "open",
  orders: [{ customerId: "market", productId: "roll", units: 90, originalUnits: 100 }],
};

describe("nightOf", () => {
  it.each([
    ["a Saturday on Friday", "2026-08-15", "2026-08-14"],
    ["a Monday on Saturday, because Sunday bakes nothing", "2026-08-17", "2026-08-15"],
    ["the day after Christmas on Christmas eve", "2026-12-26", "2026-12-24"],
  ])("makes an order for %s", (_, deliveryDate, night) => {
    expect(nightOf({ deliveryDate }, { run: nightOn("2026-08-12"), workDays: USUAL_WORK_DAYS })).toBe(night);
  });
});

describe("deliveryDatesToChoose", () => {
  it("starts on the next day while the night is open, and on the first day of the next night after that", () => {
    const saturday = nightOn("2026-08-15");
    expect(deliveryDatesToChoose({ ...saturday, stage: "open" })).toEqual({
      first: "2026-08-16",
      last: "2026-10-14",
    });
    expect(deliveryDatesToChoose({ ...saturday, stage: "picked" }).first).toBe("2026-08-18");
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
    expect(problemsOf(party, friday, [])).toEqual([]);
  });

  it("names everything that is missing at once", () => {
    const empty = { id: "new", customerName: " ", deliveryDate: "", items: [] };
    expect(problemsOf(empty, friday, [])).toEqual(["no-name", "too-early", "no-product"]);
    const noUnits = { ...party, items: [{ productId: "pizza", units: 0 }] };
    expect(problemsOf(noUnits, friday, [])).toEqual(["no-product"]);
    expect(problemsOf({ ...party, deliveryDate: "2026-10-14" }, friday, [])).toEqual(["too-late"]);
  });
});

describe("problemsOf, with a regular customer", () => {
  const regulars: Customer[] = [{ id: "market", name: "Market Sun", shortName: "Sun", segment: "supermarket" }];
  const ordered = { ...party, customerName: "  market SUN" };

  it("asks what happens to the usual order, however the name is written", () => {
    expect(problemsOf(ordered, friday, regulars)).toEqual(["no-answer"]);
    expect(problemsOf({ ...ordered, customerName: "Sun" }, friday, regulars)).toEqual(["no-answer"]);
    const answered = { ...ordered, usualOrder: { customerId: "market", isReplaced: false } };
    expect(problemsOf(answered, friday, regulars)).toEqual([]);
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
    ["one in the place of the usual order", { ...party, usualOrder: { customerId: "market", isReplaced: true } }],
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

describe("an order in the place of the usual one", () => {
  const instead = (deliveryDate: string, units: number): SpecialOrder => ({
    id: `instead-${deliveryDate}`,
    customerName: "Market",
    deliveryDate,
    items: [{ productId: "roll", units }],
    usualOrder: { customerId: "market", isReplaced: true },
  });
  const forSaturday = instead("2026-08-15", 500);
  const unitsOfNight = ({ orders }: ProductionRun) => orders.map(({ customerId, units }) => [customerId, units]);
  const saturday: ProductionRun = { ...friday, ...nightOn("2026-08-15") };

  it("takes the line of the customer, and gives it back when it is canceled", () => {
    const replaced = withUsualOrdersReplaced(friday, [forSaturday]);
    expect(replaced.orders).toEqual([{ ...friday.orders[0], units: 500, replacedUnits: 90 }]);
    expect(withUsualOrdersReplaced(replaced, [], [forSaturday])).toEqual(friday);
  });

  it("does not become one more customer of the night", () => {
    const night = withSpecialOrders(withUsualOrdersReplaced(friday, [forSaturday]), [forSaturday], products);
    expect(unitsOfNight(night)).toEqual([["market", 500]]);
  });

  it("changes nothing on the other nights", () => {
    expect(withUsualOrdersReplaced(friday, [instead("2026-08-18", 500)])).toEqual(friday);
  });

  it("keeps the part of the other days when one night bakes for two", () => {
    const sunday = instead("2026-08-16", 500);
    expect(unitsOfNight(withUsualOrdersReplaced(saturday, [sunday]))).toEqual([["market", 545]]);
    const both = [sunday, instead("2026-08-17", 200)];
    expect(unitsOfNight(withUsualOrdersReplaced(saturday, both))).toEqual([["market", 700]]);
  });

  it("keeps what was typed in the orders when the special order changes or is canceled", () => {
    const sunday = instead("2026-08-16", 500);
    const night = withUsualOrdersReplaced(saturday, [sunday]);
    const typed = { ...night, orders: night.orders.map((order) => ({ ...order, units: 600 })) };
    const changed = withUsualOrdersReplaced(typed, [instead("2026-08-16", 520)], [sunday]);
    expect(unitsOfNight(changed)).toEqual([["market", 620]]);
    expect(unitsOfNight(withUsualOrdersReplaced(typed, [], [sunday]))).toEqual([["market", 145]]);
  });

  it("follows the line of the customer only when the whole line is this order", () => {
    const night = withUsualOrdersReplaced(friday, [forSaturday]);
    expect(linesOfSpecialOrder(forSaturday, [forSaturday], night)).toEqual(night.orders);
    expect(linesOfSpecialOrder(forSaturday, [forSaturday, { ...forSaturday, id: "second" }], night)).toEqual([]);
    const sunday = instead("2026-08-16", 500);
    expect(linesOfSpecialOrder(sunday, [sunday], withUsualOrdersReplaced(saturday, [sunday]))).toEqual([]);
  });
});

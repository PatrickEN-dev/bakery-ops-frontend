import { describe, expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import type { Customer, Product, ProductKind } from "./catalog";
import type { DeliveryRecord } from "./history";
import { compareWithUsual, ordersByCustomer, usualSale } from "./usual-orders";

const THURSDAYS = ["2026-08-06", "2026-07-30", "2026-07-23", "2026-07-16", "2026-07-09"];

function delivered(deliveryDate: string, productId: string, market: number, school: number): DeliveryRecord {
  return {
    deliveryDate,
    productId,
    producedUnits: market + school,
    unitCostCents: 10,
    salePriceCents: 50,
    sales: [
      { customerId: "market", dispatchedUnits: market, soldUnits: market - 5 },
      { customerId: "school", dispatchedUnits: school, soldUnits: school },
    ],
  };
}

const customers: Customer[] = [
  { id: "market", name: "Market", shortName: "Market", segment: "supermarket" },
  { id: "school", name: "School", shortName: "School", segment: "institution" },
];

const product = (id: string, kind: ProductKind): Product => ({
  id,
  name: id,
  kind,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
});
const products = [product("roll", "bread"), product("loaf", "bread"), product("brigadeiro", "sweet")];
const catalog = { customers, products };

const history = THURSDAYS.flatMap((date, index) => [
  delivered(date, "roll", 100 + index * 10, 50),
  delivered(date, "loaf", 20, 10),
]);

const order = (customerId: string, units: number) => ({
  customerId,
  productId: "roll",
  units,
  originalUnits: units,
});

describe("compareWithUsual", () => {
  const usualUnits = (records: DeliveryRecord[], deliveryDates: string[]) =>
    compareWithUsual([], products, records, deliveryDates, USUAL_WORK_DAYS).usualUnits;

  it("averages what shipped on the last four same weekdays", () => {
    expect(usualUnits(history, ["2026-08-13"])).toBe(115 + 50 + 20 + 10);
  });

  it("adds the deliveries that one night bakes for", () => {
    const sundays = delivered("2026-08-09", "roll", 30, 0);
    expect(usualUnits([...history, sundays], ["2026-08-13", "2026-08-16"])).toBe(195 + 30);
  });

  it("leaves holidays out", () => {
    const mondays = [delivered("2026-09-07", "roll", 900, 0), delivered("2026-08-31", "roll", 100, 0)];
    expect(usualUnits(mondays, ["2026-09-14"])).toBe(100);
  });

  it("does not guess when a delivery has no history", () => {
    expect(usualUnits(history, ["2026-08-13", "2026-08-14"])).toBeNull();
  });
});

describe("usualSale", () => {
  const roll = { customerId: "market", productId: "roll" };
  const loaf = { customerId: "market", productId: "loaf" };

  it("averages what the customer sold, not what it ordered, on the last four same weekdays", () => {
    expect(usualSale(history, [roll], ["2026-08-13"], USUAL_WORK_DAYS)).toBe(110);
    expect(usualSale(history, [{ customerId: "school", productId: "roll" }], ["2026-08-13"], USUAL_WORK_DAYS)).toBe(50);
  });

  it("adds the deliveries that one night bakes for", () => {
    const weekend = [delivered("2026-08-09", "roll", 305, 0), delivered("2026-08-10", "roll", 205, 0)];
    expect(usualSale(weekend, [roll], ["2026-08-16", "2026-08-17"], USUAL_WORK_DAYS)).toBe(300 + 200);
  });

  it("leaves holidays out", () => {
    const mondays = [delivered("2026-09-07", "roll", 905, 0), delivered("2026-08-31", "roll", 105, 0)];
    expect(usualSale(mondays, [roll], ["2026-09-14"], USUAL_WORK_DAYS)).toBe(100);
  });

  it("adds the lines of an order", () => {
    expect(usualSale(history, [roll, loaf], ["2026-08-13"], USUAL_WORK_DAYS)).toBe(110 + 15);
  });

  it("says nothing about what the customer never had, and leaves it out of the sum", () => {
    const neverHad = { customerId: "cafe", productId: "roll" };
    expect(usualSale(history, [neverHad], ["2026-08-13"], USUAL_WORK_DAYS)).toBeNull();
    expect(usualSale(history, [{ ...roll, productId: "bun" }], ["2026-08-13"], USUAL_WORK_DAYS)).toBeNull();
    expect(usualSale([], [roll], ["2026-08-13"], USUAL_WORK_DAYS)).toBeNull();
    expect(usualSale(history, [roll, neverHad], ["2026-08-13"], USUAL_WORK_DAYS)).toBe(110);
  });
});

describe("ordersByCustomer", () => {
  const compare = (market: number, school: number) =>
    ordersByCustomer(
      [order("market", market), order("school", school)],
      catalog,
      history,
      ["2026-08-13"],
      USUAL_WORK_DAYS,
    );

  it("compares each customer with its own usual order", () => {
    const [market, school] = compare(135, 66);
    expect(market).toMatchObject({ units: 135, usualUnits: 135, difference: { direction: "level" }, isUnusual: false });
    expect(school).toMatchObject({ units: 66, usualUnits: 60, difference: { direction: "up" }, isUnusual: false });
  });

  it("calls an order unusual from 15% on, up or down", () => {
    expect(compare(135, 69)[1]?.isUnusual).toBe(true);
    expect(compare(135, 68)[1]?.isUnusual).toBe(false);
    expect(compare(135, 51)[1]?.isUnusual).toBe(true);
    expect(compare(135, 0)[1]).toMatchObject({ units: 0, difference: { rate: -1 }, isUnusual: true });
  });

  it("compares only the breads, in the order and in what was usual", () => {
    const sweets = { ...order("school", 500), productId: "brigadeiro" };
    const usual = { usualUnits: 60, difference: { rate: 0 }, isUnusual: false };
    const [, school] = ordersByCustomer(
      [order("school", 60), sweets],
      catalog,
      history,
      ["2026-08-13"],
      USUAL_WORK_DAYS,
    );
    expect(school).toMatchObject({ units: 560, ...usual });

    const withSweets = [...history, ...THURSDAYS.map((date) => delivered(date, "brigadeiro", 0, 500))];
    expect(
      ordersByCustomer([order("school", 60)], catalog, withSweets, ["2026-08-13"], USUAL_WORK_DAYS)[1],
    ).toMatchObject(usual);
  });

  it("does not judge a customer without history", () => {
    const schoolOrder = order("school", 500);
    expect(ordersByCustomer([schoolOrder], catalog, [], ["2026-08-13"], USUAL_WORK_DAYS)[1]).toEqual({
      customerId: "school",
      quantities: [schoolOrder],
      units: 500,
      usualUnits: null,
      difference: null,
      isUnusual: false,
    });
  });
});

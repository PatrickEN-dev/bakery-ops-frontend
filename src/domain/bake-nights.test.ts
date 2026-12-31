import { describe, expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import {
  bakeNights,
  breadsOfNights,
  datesWithoutProduction,
  heaviestNight,
  madeBesidesTheBread,
  needsCheck,
  type BakeNight,
} from "./bake-nights";
import type { Product, ProductKind } from "./catalog";
import type { PlannedDelivery } from "./planning";
import type { ProductionRun } from "./production-run";
import { withSpecialOrders, type SpecialOrder } from "./special-order";
import { nightOn } from "./test-night";

const product = (id: string, kind: ProductKind): Product => ({
  id,
  name: id,
  kind,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
});
const products = [product("roll", "bread"), product("margherita", "pizza")];

const run: ProductionRun = {
  ...nightOn("2026-08-14"),
  stage: "open",
  orders: [{ customerId: "a", productId: "roll", units: 70, originalUnits: 70 }],
};

const delivery = (
  deliveryDate: string,
  productionDate: string,
  units: number,
  isAdjusted = false,
): PlannedDelivery => ({
  deliveryDate,
  productionDate,
  quantities: [{ productId: "roll", units, suggestedUnits: isAdjusted ? units + 100 : units, isAdjusted }],
});

const nightsOf = (
  open: ProductionRun,
  plannedDeliveries: readonly PlannedDelivery[],
  specialOrders: readonly SpecialOrder[] = [],
) =>
  bakeNights({
    run: withSpecialOrders(open, specialOrders, products),
    plannedDeliveries,
    specialOrders,
    catalog: { products },
  });

const pizzasFor = (deliveryDate: string, units: number): SpecialOrder => ({
  id: `pizzas-${deliveryDate}`,
  customerName: "Party",
  deliveryDate,
  items: [{ productId: "margherita", units }],
});

describe("bakeNights", () => {
  it("joins the deliveries that one night bakes for", () => {
    const planned = [
      delivery("2026-08-16", "2026-08-15", 60),
      delivery("2026-08-17", "2026-08-15", 40, true),
      delivery("2026-08-18", "2026-08-17", 50),
    ];
    expect(nightsOf(run, planned)).toMatchObject([
      { productionDate: "2026-08-14", deliveryDates: ["2026-08-15"], units: 70, isAdjusted: false },
      {
        productionDate: "2026-08-15",
        deliveryDates: ["2026-08-16", "2026-08-17"],
        units: 100,
        isAdjusted: true,
      },
      { productionDate: "2026-08-17", deliveryDates: ["2026-08-18"], units: 50, isAdjusted: false },
    ]);
  });

  it("compares the nights by bread alone, because only bread has a plan", () => {
    const pizzas = { customerId: "a", productId: "margherita", units: 40, originalUnits: 40 };
    const nights = nightsOf({ ...run, orders: [...run.orders, pizzas] }, []);
    expect(nights).toMatchObject([{ units: 70 }]);
    expect(nights.map((night) => madeBesidesTheBread(night, products))).toEqual([[pizzas]]);
  });

  it("puts each special order on the night before its delivery, and only while that night is planned", () => {
    const planned = [delivery("2026-08-16", "2026-08-15", 60), delivery("2026-08-17", "2026-08-15", 40)];
    const specialOrders = [pizzasFor("2026-08-15", 40), pizzasFor("2026-08-17", 30), pizzasFor("2026-08-30", 20)];
    const nights = nightsOf(run, planned, specialOrders);
    expect(nights.map(({ units }) => units)).toEqual([70, 100]);
    expect(nights.map((night) => madeBesidesTheBread(night, products).map(({ units }) => units))).toEqual([
      [0, 40],
      [30],
    ]);
  });
});

const night = (productionDate: string, units = 100): BakeNight => ({
  productionDate,
  units,
  regular: [],
  booked: [],
  deliveryDates: [],
  deliveries: [],
  isAdjusted: false,
});

it("keeps apart what was ordered ahead in the place of the usual order", () => {
  const instead: SpecialOrder = {
    id: "instead",
    customerName: "A",
    deliveryDate: "2026-08-15",
    items: [{ productId: "roll", units: 500 }],
    usualOrder: { customerId: "a", isReplaced: true },
  };
  const orders = [{ customerId: "a", productId: "roll", units: 520, originalUnits: 70, replacedUnits: 70 }];
  const nights = nightsOf({ ...run, orders }, [], [instead]);
  expect(nights).toMatchObject([{ units: 20, booked: [{ productId: "roll", units: 500 }] }]);
});

it("adds up each bread of all the nights, special orders too, from the largest to the smallest", () => {
  const loaf = product("loaf", "bread");
  const rolls: SpecialOrder = { ...pizzasFor("2026-08-15", 30), items: [{ productId: "roll", units: 5 }] };
  const planned = delivery("2026-08-18", "2026-08-17", 100);
  const loaves = { productId: "loaf", units: 300, suggestedUnits: 300, isAdjusted: false };
  const nights = nightsOf(run, [{ ...planned, quantities: [...planned.quantities, loaves] }], [rolls]);
  expect(breadsOfNights(nights, [...products, loaf])).toEqual([
    { productId: "loaf", units: 300 },
    { productId: "roll", units: 175 },
  ]);
});

it("does not call a confirmed average a change", () => {
  const confirmed = { productId: "roll", units: 900, suggestedUnits: 900, isAdjusted: true };
  const planned = [{ deliveryDate: "2026-08-14", productionDate: "2026-08-13", quantities: [confirmed] }];
  const run: ProductionRun = { ...nightOn("2026-08-12"), stage: "open", orders: [] };
  expect(nightsOf(run, planned)[1]).toMatchObject({ units: 900, isAdjusted: false });
});

describe("needsCheck", () => {
  const holiday = delivery("2026-09-07", "2026-09-05", 800);
  const confirmedHoliday = delivery("2026-09-07", "2026-09-05", 800, true);

  it("asks for the plan of a holiday or a payday, not of an ordinary day", () => {
    expect(needsCheck(holiday, USUAL_WORK_DAYS)).toBe(true);
    expect(needsCheck(delivery("2026-08-06", "2026-08-05", 900), USUAL_WORK_DAYS)).toBe(true);
    expect(needsCheck(delivery("2026-09-06", "2026-09-05", 900), USUAL_WORK_DAYS)).toBe(false);
  });

  it("is satisfied only when every bread was changed or confirmed", () => {
    expect(needsCheck(confirmedHoliday, USUAL_WORK_DAYS)).toBe(false);
    const half = { ...holiday, quantities: [...confirmedHoliday.quantities, ...holiday.quantities] };
    expect(needsCheck(half, USUAL_WORK_DAYS)).toBe(true);
  });
});

describe("datesWithoutProduction", () => {
  it("names the dates between two nights that bake nothing", () => {
    const nights = [night("2026-12-24"), night("2026-12-26"), night("2026-12-28")];
    expect(datesWithoutProduction(nights)).toEqual(["2026-12-25", "2026-12-27"]);
    expect(datesWithoutProduction([night("2026-12-28"), night("2026-12-29")])).toEqual([]);
    expect(datesWithoutProduction([])).toEqual([]);
  });
});

describe("heaviestNight", () => {
  it("names the heaviest of two heavy nights when the others are light", () => {
    const nights = [night("2026-12-31", 12_634), night("2027-01-02", 11_881), night("2027-01-04", 5_265)];
    expect(heaviestNight(nights)?.productionDate).toBe("2026-12-31");
  });

  it("names no night when they are all similar", () => {
    const usual = night("2026-08-12", 100);
    expect(heaviestNight([usual, night("2026-08-13", 115)])?.productionDate).toBe("2026-08-13");
    expect(heaviestNight([usual, night("2026-08-13", 114)])).toBeNull();
    expect(heaviestNight([night("2026-08-12", 0), night("2026-08-13", 0)])).toBeNull();
    expect(heaviestNight([usual])).toBeNull();
  });
});

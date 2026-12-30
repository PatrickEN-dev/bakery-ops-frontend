import { describe, expect, it } from "vitest";
import type { Customer, Ingredient, Product } from "./catalog";
import type { DeliveryRecord } from "./history";
import {
  averageSalesByWeekday,
  customerSalesCents,
  ingredientSpending,
  salesByDay,
  salesBySegment,
  strongestWeekday,
  summarizeEarnings,
  trendBetween,
  weekdayAverages,
  weekdayContrast,
} from "./sales";

const MONDAY = "2026-08-10";
const TUESDAY = "2026-08-11";

const customers: Customer[] = [
  { id: "market", name: "Market", shortName: "Market", segment: "supermarket" },
  { id: "corner", name: "Corner", shortName: "Corner", segment: "supermarket" },
  { id: "school", name: "School", shortName: "School", segment: "institution" },
];

const records: DeliveryRecord[] = [
  {
    deliveryDate: MONDAY,
    productId: "roll",
    producedUnits: 110,
    unitCostCents: 20,
    salePriceCents: 50,
    sales: [
      { customerId: "market", dispatchedUnits: 60, soldUnits: 50 },
      { customerId: "school", dispatchedUnits: 40, soldUnits: 40 },
    ],
  },
  {
    deliveryDate: TUESDAY,
    productId: "roll",
    producedUnits: 50,
    unitCostCents: 20,
    salePriceCents: 60,
    sales: [{ customerId: "corner", dispatchedUnits: 50, soldUnits: 50 }],
  },
];

const flour: Ingredient = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack",
  packGrams: 1_000,
  packPriceCents: 400,
};
const salt: Ingredient = { ...flour, id: "salt", name: "Salt", packPriceCents: 100 };
const roll: Product = {
  id: "roll",
  name: "Roll",
  bakedGrams: 50,
  salePriceCents: 60,
  orderStep: 10,
  recipe: {
    yieldUnits: 10,
    waterGrams: 0,
    items: [
      { ingredientId: "salt", grams: 100 },
      { ingredientId: "flour", grams: 1_000 },
    ],
  },
};

describe("sales", () => {
  it("values what was sold at the price of its day and charges everything that was baked", () => {
    expect(summarizeEarnings(records)).toEqual({
      salesCents: 90 * 50 + 50 * 60,
      ingredientsCents: 160 * 20,
      leftCents: 7_500 - 3_200,
    });
  });

  it("has one entry for every day of the period, also for days without deliveries", () => {
    expect(salesByDay(records, { lastDate: TUESDAY, days: 3 })).toEqual([
      { deliveryDate: "2026-08-09", salesCents: 0 },
      { deliveryDate: MONDAY, salesCents: 4_500 },
      { deliveryDate: TUESDAY, salesCents: 3_000 },
    ]);
  });

  it("splits the sales by kind of customer, the largest first, without losing a cent", () => {
    const segments = salesBySegment(records, customers);
    expect(segments).toEqual([
      { segment: "supermarket", salesCents: 5_500, share: 5_500 / 7_500 },
      { segment: "institution", salesCents: 2_000, share: 2_000 / 7_500 },
    ]);
    expect(customerSalesCents(records, "corner")).toBe(3_000);
  });

  it("compares each weekday with the average day of the product, Monday first", () => {
    const [monday, tuesday, wednesday] = weekdayAverages(records, "roll");
    expect(monday).toEqual({ weekday: 1, units: 90, ratioToAverage: (90 * 7) / 140 });
    expect(tuesday).toMatchObject({ weekday: 2, units: 50 });
    expect(wednesday).toMatchObject({ units: 0, ratioToAverage: 0 });
  });

  it("leaves holidays out of the weekday averages", () => {
    const holiday = records.map((record) => ({ ...record, deliveryDate: "2026-09-07" }));
    expect(weekdayAverages(holiday, "roll").every(({ units }) => units === 0)).toBe(true);
  });

  it("finds the weekday on which most products sell best", () => {
    const profile = weekdayAverages(records, "roll");
    expect(strongestWeekday([profile, profile, []])).toEqual({ weekday: 1, productCount: 2 });
    expect(strongestWeekday([weekdayAverages([], "roll")])).toBeNull();
  });

  it("orders the ingredients by what was spent on them", () => {
    expect(ingredientSpending(records, { products: [roll], ingredients: [salt, flour] })).toEqual([
      { ingredientId: "flour", costCents: 6_400 },
      { ingredientId: "salt", costCents: 160 },
    ]);
  });

  it("answers with zeros for a period without records", () => {
    expect(summarizeEarnings([])).toEqual({ salesCents: 0, ingredientsCents: 0, leftCents: 0 });
    expect(salesBySegment([], customers).every(({ share }) => share === 0)).toBe(true);
    expect(weekdayAverages([], "roll").every(({ ratioToAverage }) => ratioToAverage === 0)).toBe(true);
  });

  it("calls a change under one percent level and compares with nothing when there is no past", () => {
    expect(trendBetween(1_000, 1_005)?.direction).toBe("level");
    expect(trendBetween(1_000, 1_100)).toEqual({ direction: "up", rate: 0.1 });
    expect(trendBetween(1_000, 900)?.direction).toBe("down");
    expect(trendBetween(0, 900)).toBeNull();
  });
});

describe("sales by weekday", () => {
  const days = [
    { deliveryDate: "2026-09-07", salesCents: 90_000 },
    { deliveryDate: "2026-09-14", salesCents: 10_000 },
    { deliveryDate: "2026-09-21", salesCents: 20_000 },
    { deliveryDate: "2026-09-19", salesCents: 30_000 },
  ] as const;

  it("averages the days of each weekday from Monday on and leaves holidays out", () => {
    const weekdays = averageSalesByWeekday(days);
    expect(weekdays.map(({ weekday }) => weekday)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(weekdays[0]).toEqual({ weekday: 1, averageCents: 15_000 });
    expect(weekdays[5]).toEqual({ weekday: 6, averageCents: 30_000 });
    expect(weekdays[1]?.averageCents).toBe(0);
  });

  it("compares the strongest with the weakest weekday that has sales", () => {
    const contrast = weekdayContrast(averageSalesByWeekday(days));
    expect(contrast).toMatchObject({ strongest: { weekday: 6 }, weakest: { weekday: 1 }, rate: 1 });
    expect(weekdayContrast(averageSalesByWeekday([]))).toBeNull();
    expect(weekdayContrast([{ weekday: 1, averageCents: 100 }])).toBeNull();
  });
});

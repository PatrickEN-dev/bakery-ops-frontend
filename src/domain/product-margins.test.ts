import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import type { DeliveryRecord } from "./history";
import { productsAtALoss, productsWithSmallerMargin } from "./product-margins";
import { breadOf } from "./test-plant";

const LAST_DAY = "2026-08-12";
const week = { lastDate: LAST_DAY, days: 7 };

const flourAt = (packPriceCents: number) => ({
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack" as const,
  packGrams: 25_000,
  packPriceCents,
});

describe("productsAtALoss", () => {
  const lostWith = (packPriceCents: number) =>
    productsAtALoss({ products: [breadOf("roll")], ingredients: [flourAt(packPriceCents)] });

  it("names a bread as soon as its ingredients cost all of its price", () => {
    expect(lostWith(24_500)).toEqual([]);
    expect(lostWith(25_000)).toMatchObject([{ product: { id: "roll" }, unitCostCents: 50 }]);
    expect(lostWith(30_000)).toMatchObject([{ product: { id: "roll" }, unitCostCents: 60 }]);
  });
});

describe("productsWithSmallerMargin", () => {
  const soldOn = (daysAgo: number, productId: string, unitCostCents: number, soldUnits = 100): DeliveryRecord => ({
    deliveryDate: addDays(LAST_DAY, -daysAgo),
    productId,
    producedUnits: 100,
    unitCostCents,
    salePriceCents: 50,
    sales: [{ customerId: "market", dispatchedUnits: 100, soldUnits }],
  });
  const smallerIn = (records: DeliveryRecord[]) =>
    productsWithSmallerMargin(records, ["roll", "loaf", "bun"].map(breadOf), week).map(
      ({ product, rate, rateBefore }) => [product.id, rate, rateBefore],
    );

  it("names a margin that fell ten points against the days before, and not nine", () => {
    expect(smallerIn([soldOn(7, "roll", 20), soldOn(0, "roll", 25)])).toEqual([["roll", 0.5, 0.6]]);
    expect(smallerIn([soldOn(7, "roll", 20), soldOn(0, "roll", 24.5)])).toEqual([]);
    expect(smallerIn([soldOn(7, "roll", 25), soldOn(0, "roll", 20)])).toEqual([]);
  });

  it("puts the largest fall first", () => {
    const before = ["roll", "loaf", "bun"].map((id) => soldOn(7, id, 20));
    const now = [soldOn(0, "roll", 25), soldOn(0, "loaf", 35), soldOn(0, "bun", 30)];
    expect(smallerIn([...before, ...now]).map(([id]) => id)).toEqual(["loaf", "bun", "roll"]);
  });

  it("counts the bread that was baked and not sold", () => {
    expect(smallerIn([soldOn(7, "roll", 20), soldOn(0, "roll", 20, 80)])).toEqual([["roll", 0.5, 0.6]]);
  });

  it("compares only the two weeks, and only a bread that was sold in both", () => {
    expect(smallerIn([soldOn(14, "roll", 10), soldOn(13, "roll", 25), soldOn(6, "roll", 25)])).toEqual([]);
    expect(smallerIn([soldOn(0, "roll", 60)])).toEqual([]);
    expect(smallerIn([soldOn(7, "roll", 20), soldOn(0, "roll", 45, 0)])).toEqual([]);
  });
});

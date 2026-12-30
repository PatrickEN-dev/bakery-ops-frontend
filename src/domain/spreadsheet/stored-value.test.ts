import { describe, expect, it } from "vitest";
import type { DataTarget } from "../data-change";
import { storedValue, type LeftOutReason, type Unit } from "./stored-value";
import { testCatalog } from "./test-vocabulary";

const order: DataTarget = { kind: "orders", customerId: "moon", productId: "roll" };
const cakeOrder: DataTarget = { kind: "plan", deliveryDate: "2027-03-12", productId: "cake" };
const stock: DataTarget = { kind: "stock", ingredientId: "flour" };
const packPrice: DataTarget = { kind: "pack-prices", ingredientId: "flour" };
const salePrice: DataTarget = { kind: "sale-prices", productId: "roll" };

const inUnit = (name: Unit["name"], grams: number | null = null): Unit => ({ name, grams });
const store = (target: DataTarget, amount: number, unit: Unit, nameText = "") =>
  storedValue(target, { amount, unit }, nameText, testCatalog);

describe("storedValue", () => {
  it.each<[string, DataTarget, number, Unit, number]>([
    ["units without a unit", order, 1_800, inUnit(null), 1_800],
    ["dozens", order, 12.5, inUnit("dozen"), 150],
    ["hundreds", order, 2, inUnit("hundred"), 200],
    ["thousands", order, 1.8, inUnit("thousand"), 1_800],
    ["kilograms of a 50 g roll", order, 95, inUnit("kilogram"), 1_900],
    ["kilograms of an 85 g cake", cakeOrder, 4.25, inUnit("kilogram"), 50],
    ["grams of a 50 g roll", order, 500, inUnit("gram"), 10],
    ["a stock in kilograms, to the gram", stock, 12.345, inUnit("kilogram"), 12_345],
    ["a stock in grams", stock, 500, inUnit("gram"), 500],
    ["a stock in packs of the catalogue", stock, 1.5, inUnit("pack"), 37_500],
    ["a stock in packs of the size in the file", stock, 3, inUnit("pack", 5_000), 15_000],
    ["a price per pack", packPrice, 90.5, inUnit(null), 9_050],
    ["a price per pack of the same size", packPrice, 90.5, inUnit("pack", 25_000), 9_050],
    ["a price per kilogram", packPrice, 3.62, inUnit("kilogram"), 9_050],
    ["a price per unit", salePrice, 0.58, inUnit("count"), 58],
    ["a price per dozen", salePrice, 9.6, inUnit("dozen"), 80],
    ["a price per hundred", salePrice, 60, inUnit("hundred"), 60],
    ["a price per kilogram of a 50 g roll", salePrice, 12, inUnit("kilogram"), 60],
  ])("stores %s", (_, target, amount, unit, stored) => {
    expect(store(target, amount, unit)).toBe(stored);
  });

  it.each<[string, DataTarget, number, Unit, LeftOutReason]>([
    ["half a loaf", order, 120.5, inUnit(null), "not-whole"],
    ["a weight that is not whole rolls", order, 2.51, inUnit("kilogram"), "not-whole"],
    ["an order in packs", order, 5, inUnit("pack"), "unknown-unit"],
    ["an order in a unit that is not known", order, 5, inUnit("unknown"), "unknown-unit"],
    ["a stock without a unit", stock, 5, inUnit(null), "unknown-unit"],
    ["a stock in dozens", stock, 5, inUnit("dozen"), "unknown-unit"],
    ["a price for a pack of another size", packPrice, 20, inUnit("pack", 5_000), "other-pack"],
    ["a price per dozen of an ingredient", packPrice, 20, inUnit("dozen"), "unknown-unit"],
    ["a sale price per pack", salePrice, 20, inUnit("pack"), "unknown-unit"],
  ])("refuses %s", (_, target, amount, unit, failure) => {
    expect(store(target, amount, unit)).toMatchObject({ failure });
  });

  it("takes the size of the pack from the name when the unit has none", () => {
    expect(store(stock, 3, inUnit("pack"), "Wheat flour 5kg")).toBe(15_000);
    expect(store(packPrice, 20, inUnit(null), "Wheat flour 5kg")).toEqual({
      failure: "other-pack",
      detail: "Wheat flour 5kg",
    });
  });
});

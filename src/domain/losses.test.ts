import { describe, expect, it } from "vitest";
import type { DeliveryRecord } from "./history";
import { customerLoss, lossesByDay, lossesByProduct, summarizeLosses, worstLossDay } from "./losses";

const records: DeliveryRecord[] = [
  {
    deliveryDate: "2026-08-12",
    productId: "roll",
    producedUnits: 1_000,
    unitCostCents: 10,
    salePriceCents: 50,
    sales: [
      { customerId: "a", dispatchedUnits: 700, soldUnits: 690 },
      { customerId: "b", dispatchedUnits: 280, soldUnits: 250 },
    ],
  },
  {
    deliveryDate: "2026-08-11",
    productId: "roll",
    producedUnits: 100,
    unitCostCents: 20,
    salePriceCents: 50,
    sales: [{ customerId: "a", dispatchedUnits: 90, soldUnits: 90 }],
  },
];

describe("losses", () => {
  it("separates production loss from sales loss and values each day at its own cost", () => {
    expect(summarizeLosses(records)).toEqual({
      productionLossRate: 30 / 1_100,
      productionLossCents: 400,
      salesLossRate: 40 / 1_070,
      salesLossCents: 400,
      totalLossCents: 800,
    });
  });

  it("adds up to the cent the values it shows side by side", () => {
    const fractional = records.map((record) => ({ ...record, unitCostCents: 10.013 }));
    const { productionLossCents, salesLossCents, totalLossCents } = summarizeLosses(fractional);
    expect(Number.isInteger(productionLossCents) && Number.isInteger(salesLossCents)).toBe(true);
    expect(totalLossCents).toBe(productionLossCents + salesLossCents);
  });

  it("lists the products from the most lost to the least", () => {
    const bun = records.map((record) => ({ ...record, productId: "bun", unitCostCents: 1 }));
    const losses = lossesByProduct([...bun, ...records]);
    expect(losses.map(({ productId, totalLossCents }) => [productId, totalLossCents])).toEqual([
      ["roll", 800],
      ["bun", 70],
    ]);
  });

  it("charges a customer only for what it received and did not sell", () => {
    expect(customerLoss(records, "a")).toEqual({
      customerId: "a",
      salesLossRate: 10 / 790,
      salesLossCents: 100,
    });
    expect(customerLoss(records, "b")).toMatchObject({ salesLossRate: 30 / 280, salesLossCents: 300 });
  });

  it("has no loss for a customer without deliveries", () => {
    expect(customerLoss(records, "nobody")).toEqual({
      customerId: "nobody",
      salesLossRate: 0,
      salesLossCents: 0,
    });
  });

  it("orders days from the oldest to the newest", () => {
    expect(lossesByDay(records)).toMatchObject([
      { deliveryDate: "2026-08-11", productionLossCents: 200, salesLossCents: 0, totalLossCents: 200 },
      { deliveryDate: "2026-08-12", productionLossCents: 200, salesLossCents: 400, totalLossCents: 600 },
    ]);
  });

  it("compares the worst day with the average day", () => {
    const uneven = records.map((record, index) => ({ ...record, unitCostCents: index === 0 ? 30 : 10 }));
    const days = lossesByDay(uneven);
    const [first = 0, second = 0] = days.map(({ totalLossCents }) => totalLossCents);
    expect(worstLossDay(days)).toMatchObject({
      deliveryDate: "2026-08-12",
      timesTheAverage: second / ((first + second) / 2),
    });
    expect(worstLossDay([])).toBeNull();
  });
});

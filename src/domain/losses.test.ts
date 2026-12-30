import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import type { DeliveryRecord } from "./history";
import { customerLoss, lossesByDay, recordsInLossReport, summarizeLosses } from "./losses";

const records: DeliveryRecord[] = [
  {
    deliveryDate: "2026-08-12",
    productId: "roll",
    producedUnits: 1_000,
    unitCostCents: 10,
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
    sales: [{ customerId: "a", dispatchedUnits: 90, soldUnits: 90 }],
  },
];

describe("losses", () => {
  it("reports the 28 days before the run and nothing else", () => {
    const history = Array.from({ length: 40 }, (_, daysAgo) => ({
      deliveryDate: addDays("2026-08-12", -daysAgo),
      productId: "roll",
      producedUnits: 0,
      unitCostCents: 0,
      sales: [],
    }));
    const dates = recordsInLossReport(history, "2026-08-12").map(({ deliveryDate }) => deliveryDate);
    expect(dates).toHaveLength(28);
    expect(dates[0]).toBe("2026-08-11");
    expect(dates.at(-1)).toBe("2026-07-15");
  });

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
});

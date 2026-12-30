import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import type { DeliveryRecord } from "./history";
import { lossesByCustomer, lossesByDay, recordsInLossReport, summarizeLosses } from "./losses";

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
      producedUnits: 1_100,
      dispatchedUnits: 1_070,
      soldUnits: 1_030,
      productionLossCents: 400,
      salesLossCents: 400,
    });
  });

  it("charges customers only for what they received and did not sell", () => {
    expect(lossesByCustomer(records)).toEqual([
      { customerId: "a", dispatchedUnits: 790, soldUnits: 780, salesLossCents: 100 },
      { customerId: "b", dispatchedUnits: 280, soldUnits: 250, salesLossCents: 300 },
    ]);
  });

  it("orders days from the oldest to the newest", () => {
    expect(lossesByDay(records)).toEqual([
      { deliveryDate: "2026-08-11", productionLossCents: 200, salesLossCents: 0 },
      { deliveryDate: "2026-08-12", productionLossCents: 200, salesLossCents: 400 },
    ]);
  });
});

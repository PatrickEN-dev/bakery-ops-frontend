import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import type { DeliveryRecord } from "./history";
import { averageUnits, lastSalesOnSameWeekday, planDeliveriesAfterRun } from "./planning";

const product = {
  id: "roll",
  name: "Roll",
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
};

function sold(deliveryDate: string, soldUnits: number): DeliveryRecord {
  return {
    deliveryDate,
    productId: "roll",
    producedUnits: soldUnits + 20,
    unitCostCents: 15,
    salePriceCents: 50,
    sales: [{ customerId: "a", dispatchedUnits: soldUnits + 10, soldUnits }],
  };
}

const wednesdays = ["2026-08-05", "2026-07-29", "2026-07-22", "2026-07-15", "2026-07-08"];

describe("lastSalesOnSameWeekday", () => {
  it("takes the four most recent same weekdays", () => {
    const history = wednesdays.map((date, index) => sold(date, 100 * (index + 1)));
    const occurrences = lastSalesOnSameWeekday(history, "roll", "2026-08-12");
    expect(occurrences.map(({ deliveryDate }) => deliveryDate)).toEqual(wednesdays.slice(0, 4));
    expect(averageUnits(occurrences)).toBe(250);
  });

  it("replaces a holiday with the week before it", () => {
    const mondays = ["2026-09-07", "2026-08-31", "2026-08-24", "2026-08-17", "2026-08-10"];
    const history = mondays.map((date) => sold(date, 100));
    const occurrences = lastSalesOnSameWeekday(history, "roll", "2026-09-14");
    expect(occurrences.map(({ deliveryDate }) => deliveryDate)).toEqual(mondays.slice(1));
  });

  it("averages zero when there is no history", () => {
    expect(averageUnits(lastSalesOnSameWeekday([], "roll", "2026-08-12"))).toBe(0);
  });
});

describe("planDeliveriesAfterRun", () => {
  const history = Array.from({ length: 49 }, (_, index) => sold(addDays("2026-08-14", -index), 100));

  it.each([
    ["a weekday", "2026-08-12", 6, "2026-08-14"],
    ["a Saturday, whose run covers two deliveries", "2026-08-15", 5, "2026-08-18"],
    ["a Christmas eve before a weekend, whose run covers three", "2027-12-24", 4, "2027-12-28"],
  ])("plans the rest of the seven delivery days after %s", (_, productionDate, count, firstDate) => {
    const plan = planDeliveriesAfterRun({ productionDate, products: [product], history, adjustments: [] });
    expect(plan).toHaveLength(count);
    expect(plan[0]?.deliveryDate).toBe(firstDate);
    expect(plan.at(-1)?.deliveryDate).toBe(addDays(productionDate, 7));
  });

  it("keeps the suggestion next to a number typed by a person", () => {
    const [firstDelivery] = planDeliveriesAfterRun({
      productionDate: "2026-08-12",
      products: [product],
      history,
      adjustments: [{ deliveryDate: "2026-08-14", productId: "roll", units: 0 }],
    });
    expect(firstDelivery?.quantities[0]).toMatchObject({ units: 0, suggestedUnits: 100, isAdjusted: true });
  });
});

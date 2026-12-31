import { describe, expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import type { ReportedDelivery } from "./history";
import { isFarFromUsual, usualLeftUnits } from "./usual-leftovers";

const WEDNESDAY = "2026-08-12";

function left(deliveryDate: string, leftUnits: number | null, productId = "roll", customerId = "market") {
  const sale = { customerId, dispatchedUnits: 200, soldUnits: leftUnits === null ? null : 200 - leftUnits };
  return { deliveryDate, productId, producedUnits: 200, unitCostCents: 15, salePriceCents: 58, sales: [sale] };
}

const usualOf = (history: ReportedDelivery[], customerId = "market") =>
  usualLeftUnits(history, { deliveryDate: WEDNESDAY, customerId }, USUAL_WORK_DAYS);

describe("what a customer usually has left", () => {
  const lastWednesdays = [
    left("2026-07-01", 180),
    left("2026-07-08", 8),
    left("2026-07-15", 12),
    left("2026-07-22", null),
    left("2026-07-29", 20),
    left("2026-08-05", 10),
    left("2026-08-05", 6, "bun"),
  ];

  it("is the average of the whole return on its last 4 answers of that weekday", () => {
    expect(usualOf(lastWednesdays)).toBe(14);
  });

  it("does not look at other days, at other customers nor at the day itself", () => {
    const others = [left(WEDNESDAY, 190), left("2026-08-11", 150), left("2026-08-05", 100, "roll", "school")];
    expect(usualOf([...lastWednesdays, ...others])).toBe(14);
    expect(usualOf([...lastWednesdays, ...others], "school")).toBe(100);
  });

  it("is nothing for a customer that never answered", () => {
    expect(usualOf([left("2026-08-05", null)])).toBe(0);
    expect(usualOf([])).toBe(0);
  });
});

describe("a return far from the usual one", () => {
  it.each([
    [5, 15, true],
    [30, 10, true],
    [4, 13, false],
    [10, 29, false],
    [0, 50, false],
    [50, 0, false],
  ])("from the usual %d to %d is %s", (usualUnits, leftUnits, expected) => {
    expect(isFarFromUsual(usualUnits, leftUnits)).toBe(expected);
  });
});

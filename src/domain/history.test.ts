import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { datesIn, lastClosedPeriod, periodBefore, recordsIn, type DeliveryRecord } from "./history";

const recordOn = (deliveryDate: string): DeliveryRecord => ({
  deliveryDate,
  productId: "roll",
  producedUnits: 0,
  unitCostCents: 0,
  salePriceCents: 0,
  sales: [],
});

describe("periods of the history", () => {
  const period = lastClosedPeriod("2026-08-12", 28);

  it("ends on the last delivery whose sales are known and has the asked number of days", () => {
    const history = Array.from({ length: 40 }, (_, daysAgo) => recordOn(addDays("2026-08-12", -daysAgo)));
    const dates = recordsIn(history, period).map(({ deliveryDate }) => deliveryDate);
    expect(dates).toHaveLength(28);
    expect(dates[0]).toBe("2026-08-11");
    expect(dates.at(-1)).toBe("2026-07-15");
    expect(datesIn(period)).toEqual(dates.toReversed());
  });

  it("compares with the same number of days, right before", () => {
    expect(datesIn(periodBefore(period)).at(-1)).toBe("2026-07-14");
    expect(datesIn(periodBefore(period))).toHaveLength(28);
  });
});

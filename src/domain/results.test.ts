import { describe, expect, it } from "vitest";
import { PAST_SPECIAL_ORDERS, type DeliveryRecord } from "./history";
import { countDays, summarizeResults } from "./results";

const WEEK = { lastDate: "2026-08-14", days: 7 };

function day(deliveryDate: string, soldUnits: number, lostUnits: number): DeliveryRecord {
  return {
    deliveryDate,
    productId: "roll",
    producedUnits: soldUnits + lostUnits,
    unitCostCents: 20,
    salePriceCents: 50,
    sales: [{ customerId: "a", dispatchedUnits: soldUnits, soldUnits }],
  };
}

describe("summarizeResults", () => {
  it("splits the sales into margin, ingredients of the bread sold and losses", () => {
    const { salesCents, marginCents, soldIngredientsCents, lossCents, marginRate } = summarizeResults(
      [day("2026-08-14", 100, 10)],
      WEEK,
    );
    expect({ salesCents, marginCents, soldIngredientsCents, lossCents }).toEqual({
      salesCents: 5_000,
      marginCents: 2_800,
      soldIngredientsCents: 2_000,
      lossCents: 200,
    });
    expect(marginRate).toBe(0.56);
  });

  it("points out only a clear change for the worse against the period before", () => {
    const against = (sold: number, lost: number) => {
      const { hasSalesDrop, hasLossRise } = summarizeResults(
        [day("2026-08-07", 100, 100), day("2026-08-14", sold, lost)],
        WEEK,
      );
      return { hasSalesDrop, hasLossRise };
    };
    expect(against(91, 109)).toEqual({ hasSalesDrop: false, hasLossRise: false });
    expect(against(90, 110)).toEqual({ hasSalesDrop: true, hasLossRise: true });
    expect(against(200, 20)).toEqual({ hasSalesDrop: false, hasLossRise: false });
  });

  it("compares with nothing when there is no period before", () => {
    expect(summarizeResults([day("2026-08-14", 100, 10)], WEEK)).toMatchObject({
      salesTrend: null,
      lossTrend: null,
      hasSalesDrop: false,
      hasLossRise: false,
    });
  });

  it("compares only the customers that answered in both periods, and still adds every sale", () => {
    const before = day("2026-08-07", 100, 0);
    const paired = [before, day("2026-08-14", 90, 0)];
    const results = summarizeResults([before, day("2026-08-14", 200, 30)], WEEK, paired);
    expect(results).toMatchObject({ salesCents: 10_000, lossCents: 600, hasSalesDrop: true, lossTrend: null });
  });
});

describe("countDays", () => {
  const days = (lastDate: string, ...dates: string[]) =>
    countDays(
      dates.map((date) => day(date, 100, 0)),
      { lastDate, days: 7 },
    );

  it("says how many days of the period have an answer", () => {
    expect(days("2026-08-14", "2026-08-07", "2026-08-08", "2026-08-14", "2026-08-14")).toEqual({
      counted: 2,
      total: 7,
    });
  });

  it("does not wait for a day when the city is closed, unless something was sold on it", () => {
    expect(days("2026-12-26", "2026-12-24")).toEqual({ counted: 1, total: 6 });
    expect(days("2026-12-26", "2026-12-24", "2026-12-25")).toEqual({ counted: 2, total: 7 });
  });

  it("does not take a special order as the answer of a day", () => {
    const party = day("2026-08-14", 100, 0);
    const sales = party.sales.map((sale) => ({ ...sale, customerId: PAST_SPECIAL_ORDERS }));
    expect(countDays([{ ...party, sales }], WEEK)).toEqual({ counted: 0, total: 7 });
  });
});

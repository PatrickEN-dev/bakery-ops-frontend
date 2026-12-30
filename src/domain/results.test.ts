import { describe, expect, it } from "vitest";
import type { DeliveryRecord } from "./history";
import { summarizeResults } from "./results";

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
});

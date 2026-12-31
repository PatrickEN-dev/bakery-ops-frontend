import { isCityClosed } from "./calendar";
import { datesIn, periodBefore, recordsIn, regularSales, type DeliveryRecord, type Period } from "./history";
import { summarizeLosses } from "./losses";
import { CLEAR_CHANGE_RATE, summarizeEarnings, trendBetween, type Trend } from "./sales";

type PeriodResults = {
  salesCents: number;
  salesTrend: Trend | null;
  hasSalesDrop: boolean;
  marginCents: number;
  marginRate: number;
  soldIngredientsCents: number;
  lossCents: number;
  lossTrend: Trend | null;
  hasLossRise: boolean;
};

export function summarizeResults(
  history: readonly DeliveryRecord[],
  period: Period,
  paired: readonly DeliveryRecord[] = history,
): PeriodResults {
  const records = recordsIn(history, period);
  const compared = recordsIn(paired, period);
  const comparedBefore = recordsIn(paired, periodBefore(period));
  const { salesCents, ingredientsCents, leftCents, leftRate } = summarizeEarnings(records);
  const { totalLossCents: lossCents } = summarizeLosses(records);
  const salesTrend = trendBetween(summarizeEarnings(comparedBefore).salesCents, summarizeEarnings(compared).salesCents);
  const lossTrend = trendBetween(
    summarizeLosses(comparedBefore).totalLossCents,
    summarizeLosses(compared).totalLossCents,
  );
  return {
    salesCents,
    salesTrend,
    hasSalesDrop: salesTrend !== null && salesTrend.rate <= -CLEAR_CHANGE_RATE,
    marginCents: leftCents,
    marginRate: leftRate,
    soldIngredientsCents: ingredientsCents - lossCents,
    lossCents,
    lossTrend,
    hasLossRise: lossTrend !== null && lossTrend.rate >= CLEAR_CHANGE_RATE,
  };
}

export function countDays(history: readonly DeliveryRecord[], period: Period): { counted: number; total: number } {
  const known = new Set(regularSales(history).map(({ deliveryDate }) => deliveryDate));
  const dates = datesIn(period);
  return {
    counted: dates.filter((date) => known.has(date)).length,
    total: dates.filter((date) => known.has(date) || !isCityClosed(date)).length,
  };
}

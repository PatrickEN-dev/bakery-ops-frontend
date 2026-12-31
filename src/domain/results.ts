import { periodBefore, recordsIn, type DeliveryRecord, type Period } from "./history";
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

export function summarizeResults(history: readonly DeliveryRecord[], period: Period): PeriodResults {
  const records = recordsIn(history, period);
  const recordsBefore = recordsIn(history, periodBefore(period));
  const { salesCents, ingredientsCents, leftCents, leftRate } = summarizeEarnings(records);
  const { totalLossCents: lossCents } = summarizeLosses(records);
  const salesTrend = trendBetween(summarizeEarnings(recordsBefore).salesCents, salesCents);
  const lossTrend = trendBetween(summarizeLosses(recordsBefore).totalLossCents, lossCents);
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

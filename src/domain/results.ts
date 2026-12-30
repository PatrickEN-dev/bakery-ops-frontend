import { periodBefore, recordsIn, type DeliveryRecord, type Period } from "./history";
import { summarizeLosses } from "./losses";
import { summarizeEarnings, trendBetween, type Trend } from "./sales";
import { shareOf } from "./share";

const CLEARLY_WORSE_RATE = 0.1;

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
  const { salesCents, ingredientsCents, leftCents } = summarizeEarnings(records);
  const { totalLossCents: lossCents } = summarizeLosses(records);
  const salesTrend = trendBetween(summarizeEarnings(recordsBefore).salesCents, salesCents);
  const lossTrend = trendBetween(summarizeLosses(recordsBefore).totalLossCents, lossCents);
  return {
    salesCents,
    salesTrend,
    hasSalesDrop: salesTrend !== null && salesTrend.rate <= -CLEARLY_WORSE_RATE,
    marginCents: leftCents,
    marginRate: shareOf(leftCents, salesCents),
    soldIngredientsCents: ingredientsCents - lossCents,
    lossCents,
    lossTrend,
    hasLossRise: lossTrend !== null && lossTrend.rate >= CLEARLY_WORSE_RATE,
  };
}

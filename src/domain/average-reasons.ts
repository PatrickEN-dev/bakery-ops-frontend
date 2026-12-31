import type { IsoDate, WorkDays } from "./calendar";
import { answeredSales, dispatchedUnits, regularSales, soldUnits, type ReportedDelivery } from "./history";
import { averageUnits, lastRecordsOnSameWeekday, lastSalesOnSameWeekday, OCCURRENCES_IN_AVERAGE } from "./planning";
import { CLEAR_CHANGE_RATE, trendBetween, type Trend } from "./sales";
import { shareOf } from "./share";

const RELEVANT_LEFTOVER_RATE = 0.05;

type AverageReasons = { sales: number[]; change: Trend | null; leftUnits: number };

export function reasonsOfAverage(
  history: readonly ReportedDelivery[],
  productId: string,
  deliveryDate: IsoDate,
  workDays: WorkDays,
): AverageReasons {
  const regular = regularSales(history);
  const sales = lastSalesOnSameWeekday(regular, productId, deliveryDate, workDays).toReversed();
  const trend = trendBetween(averageUnits(sales.slice(0, -2)), averageUnits(sales.slice(-2)));
  const isClear =
    trend !== null && sales.length === OCCURRENCES_IN_AVERAGE && Math.abs(trend.rate) >= CLEAR_CHANGE_RATE;
  const answered = answeredSales(lastRecordsOnSameWeekday(regular, productId, deliveryDate, workDays));
  const received = averageUnits(answered.map(dispatchedUnits));
  const leftUnits = averageUnits(answered.map((record) => dispatchedUnits(record) - soldUnits(record)));
  return {
    sales: sales.map(Math.round),
    change: isClear ? trend : null,
    leftUnits: shareOf(leftUnits, received) >= RELEVANT_LEFTOVER_RATE ? leftUnits : 0,
  };
}

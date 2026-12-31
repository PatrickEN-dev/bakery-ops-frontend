import type { IsoDate } from "./calendar";
import type { Customer } from "./catalog";
import {
  datesIn,
  dispatchedUnits,
  periodBefore,
  recordsOfCustomer,
  soldUnits,
  type DeliveryRecord,
  type Period,
} from "./history";
import { returnedWithDefect } from "./leftovers";
import { LOSS_DESTINATIONS, lossesByCause, type LossDestination, type PastLoss } from "./night-floor";
import type { ProductQuantity } from "./production-run";
import { summarizeEarnings, trendBetween, type Trend } from "./sales";
import { shareOf } from "./share";
import { toWholeReais } from "./units";

const EXTRAORDINARY_TIMES = 2;
const EVEN_DAYS_TIMES = 1.25;

type LossSummary = {
  productionLossCents: number;
  salesLossRate: number;
  salesLossCents: number;
  totalLossCents: number;
};

type PeriodPath = {
  producedCents: number;
  leftInTheBakeryCents: number;
  deliveredCents: number;
  leftWithCustomersCents: number;
  soldCents: number;
  soldRate: number;
};

type CustomerLoss = { customerId: string; salesLossRate: number; salesLossCents: number };

type PeriodUnits = {
  producedUnits: number;
  leftInTheBakeryUnits: number;
  leftInTheBakeryRate: number;
  deliveredUnits: number;
  leftWithCustomersUnits: number;
  soldUnits: number;
  lostRate: number;
};

export type ProductLoss = LossSummary & PeriodUnits & { productId: string };

export type DailyLoss = LossSummary & { deliveryDate: IsoDate };

type CauseLoss = ReturnType<typeof lossesByCause>[number] & { lossCentsBefore: number; trend: Trend | null };

type LossChange = { trend: Trend; decisiveDate: IsoDate | null };

export function summarizeLosses(records: readonly DeliveryRecord[]): LossSummary {
  let dispatched = 0;
  let sold = 0;
  let productionLossCents = 0;
  let salesLossCents = 0;
  for (const record of records) {
    const recordDispatched = dispatchedUnits(record);
    const recordSold = soldUnits(record);
    dispatched += recordDispatched;
    sold += recordSold;
    productionLossCents += (record.producedUnits - recordDispatched) * record.unitCostCents;
    salesLossCents += (recordDispatched - recordSold) * record.unitCostCents;
  }
  productionLossCents = Math.round(productionLossCents);
  salesLossCents = Math.round(salesLossCents);
  return {
    productionLossCents,
    salesLossRate: shareOf(dispatched - sold, dispatched),
    salesLossCents,
    totalLossCents: productionLossCents + salesLossCents,
  };
}

export function periodPath(records: readonly DeliveryRecord[]): PeriodPath {
  const { productionLossCents, salesLossCents } = summarizeLosses(records);
  const producedCents = toWholeReais(summarizeEarnings(records).ingredientsCents);
  const leftInTheBakeryCents = toWholeReais(productionLossCents);
  const leftWithCustomersCents = toWholeReais(salesLossCents);
  const deliveredCents = producedCents - leftInTheBakeryCents;
  const soldCents = deliveredCents - leftWithCustomersCents;
  return {
    producedCents,
    leftInTheBakeryCents,
    deliveredCents,
    leftWithCustomersCents,
    soldCents,
    soldRate: shareOf(soldCents, producedCents),
  };
}

export function periodUnits(records: readonly DeliveryRecord[]): PeriodUnits {
  const total = (unitsIn: (record: DeliveryRecord) => number) =>
    records.reduce((units, record) => units + unitsIn(record), 0);
  const producedUnits = total((record) => record.producedUnits);
  const deliveredUnits = total(dispatchedUnits);
  const sold = total(soldUnits);
  const leftInTheBakeryUnits = producedUnits - deliveredUnits;
  return {
    producedUnits,
    leftInTheBakeryUnits,
    leftInTheBakeryRate: shareOf(leftInTheBakeryUnits, producedUnits),
    deliveredUnits,
    leftWithCustomersUnits: deliveredUnits - sold,
    soldUnits: sold,
    lostRate: shareOf(producedUnits - sold, producedUnits),
  };
}

export function lossesByCustomer(
  records: readonly DeliveryRecord[],
  customers: readonly Pick<Customer, "id">[],
): CustomerLoss[] {
  return customers
    .map(({ id: customerId }) => {
      const { salesLossRate, salesLossCents } = summarizeLosses(recordsOfCustomer(records, customerId));
      return { customerId, salesLossRate, salesLossCents };
    })
    .toSorted((a, b) => b.salesLossCents - a.salesLossCents);
}

export function lossesByDay(records: readonly DeliveryRecord[]): DailyLoss[] {
  const deliveryDates = [...new Set(records.map(({ deliveryDate }) => deliveryDate))].toSorted();
  return deliveryDates.map((deliveryDate) => ({
    deliveryDate,
    ...summarizeLosses(records.filter((record) => record.deliveryDate === deliveryDate)),
  }));
}

export function lossesByProduct(records: readonly DeliveryRecord[]): ProductLoss[] {
  const productIds = [...new Set(records.map(({ productId }) => productId))];
  return productIds
    .map((productId) => {
      const own = records.filter((record) => record.productId === productId);
      return { productId, ...summarizeLosses(own), ...periodUnits(own) };
    })
    .toSorted((a, b) => b.totalLossCents - a.totalLossCents);
}

export function lossesIn(losses: readonly PastLoss[], period: Period): PastLoss[] {
  const dates = datesIn(period);
  return losses.filter(({ deliveryDate }) => dates.includes(deliveryDate));
}

export function causesCompared(losses: readonly PastLoss[], period: Period): CauseLoss[] {
  const before = lossesByCause(lossesIn(losses, periodBefore(period)));
  return lossesByCause(lossesIn(losses, period)).map((loss) => {
    const lossCentsBefore = before.find(({ cause }) => cause === loss.cause)?.lossCents ?? 0;
    return { ...loss, lossCentsBefore, trend: trendBetween(lossCentsBefore, loss.lossCents) };
  });
}

export function lossesByDestination(
  losses: readonly PastLoss[],
): { destination: LossDestination; lossCents: number }[] {
  return LOSS_DESTINATIONS.map((destination) => {
    const own = losses.filter((loss) => loss.destination === destination);
    return { destination, lossCents: Math.round(own.reduce((total, { lossCents }) => total + lossCents, 0)) };
  })
    .filter(({ lossCents }) => lossCents > 0)
    .toSorted((a, b) => b.lossCents - a.lossCents);
}

export function defectiveReturns(
  records: readonly DeliveryRecord[],
  period: Period,
): { customerIds: string[]; items: ProductQuantity[] } {
  const returns = datesIn(period).flatMap((date) => returnedWithDefect(records, date));
  return {
    customerIds: [...new Set(returns.map(({ customerId }) => customerId))],
    items: returns.flatMap(({ items }) => items),
  };
}

export function worstLossDay(days: readonly DailyLoss[]): DailyLoss | null {
  const [worst] = days.toSorted((a, b) => b.totalLossCents - a.totalLossCents);
  return worst && worst.totalLossCents > 0 ? worst : null;
}

export function averageDailyLossCents(days: readonly DailyLoss[]): number {
  return shareOf(totalLossOf(days), days.length);
}

export function haveEvenLosses(days: readonly DailyLoss[]): boolean {
  const losses = days.map(({ totalLossCents }) => totalLossCents);
  return Math.max(...losses) <= Math.min(...losses) * EVEN_DAYS_TIMES;
}

export function lossChange(days: readonly DailyLoss[], daysBefore: readonly DailyLoss[]): LossChange | null {
  const trend = trendBetween(totalLossOf(daysBefore), totalLossOf(days));
  if (!trend) return null;
  return { trend, decisiveDate: trend.direction === "level" ? null : decisiveDateOf(trend, days, daysBefore) };
}

function decisiveDateOf(trend: Trend, days: readonly DailyLoss[], daysBefore: readonly DailyLoss[]): IsoDate | null {
  const rose = trend.direction === "up";
  const extraordinary = extraordinaryDayOf(rose ? days : daysBefore);
  if (!extraordinary) return null;
  const { deliveryDate, excessCents } = extraordinary;
  const trendWithout = trendBetween(
    totalLossOf(daysBefore) - (rose ? 0 : excessCents),
    totalLossOf(days) - (rose ? excessCents : 0),
  );
  if (!trendWithout) return null;
  const remainingRate = rose ? trendWithout.rate : -trendWithout.rate;
  return remainingRate < Math.abs(trend.rate) / 2 ? deliveryDate : null;
}

function extraordinaryDayOf(days: readonly DailyLoss[]): { deliveryDate: IsoDate; excessCents: number } | null {
  const worst = worstLossDay(days);
  if (!worst) return null;
  const ordinaryCents = averageDailyLossCents(days.filter((day) => day !== worst));
  if (ordinaryCents === 0 || worst.totalLossCents < ordinaryCents * EXTRAORDINARY_TIMES) return null;
  return { deliveryDate: worst.deliveryDate, excessCents: worst.totalLossCents - ordinaryCents };
}

function totalLossOf(days: readonly DailyLoss[]): number {
  return days.reduce((total, { totalLossCents }) => total + totalLossCents, 0);
}

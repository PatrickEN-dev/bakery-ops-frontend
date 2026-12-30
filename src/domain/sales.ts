import { isHoliday, weekdayOf, type IsoDate } from "./calendar";
import { findById, type Catalog, type Customer, type CustomerSegment } from "./catalog";
import { ingredientCostCents } from "./costing";
import { datesIn, recordsIn, soldUnits, type DeliveryRecord, type Period } from "./history";
import { recipeConsumption } from "./production-run";
import { shareOf } from "./share";

const WEEKDAYS_FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0];
const LEVEL_CHANGE_RATE = 0.01;

export type Earnings = { salesCents: number; ingredientsCents: number; leftCents: number };

export type DailySales = { deliveryDate: IsoDate; salesCents: number };

export type ProductSales = { productId: string; units: number; salesCents: number; share: number };

export type CustomerSales = { customerId: string; salesCents: number; share: number };

export type SegmentSales = { segment: CustomerSegment; salesCents: number; share: number };

export type WeekdaySales = { weekday: number; averageCents: number };

export type WeekdayContrast = { strongest: WeekdaySales; weakest: WeekdaySales; rate: number };

export type IngredientSpend = { ingredientId: string; costCents: number };

export type Trend = { direction: "up" | "down" | "level"; rate: number };

export function summarizeEarnings(records: readonly DeliveryRecord[]): Earnings {
  let salesCents = 0;
  let ingredientsCents = 0;
  for (const record of records) {
    salesCents += soldUnits(record) * record.salePriceCents;
    ingredientsCents += record.producedUnits * record.unitCostCents;
  }
  ingredientsCents = Math.round(ingredientsCents);
  return { salesCents, ingredientsCents, leftCents: salesCents - ingredientsCents };
}

export function salesByDay(history: readonly DeliveryRecord[], period: Period): DailySales[] {
  const records = recordsIn(history, period);
  return datesIn(period).map((deliveryDate) => ({
    deliveryDate,
    salesCents: summarizeEarnings(records.filter((record) => record.deliveryDate === deliveryDate)).salesCents,
  }));
}

export function salesByProduct(records: readonly DeliveryRecord[]): ProductSales[] {
  const { salesCents: totalCents } = summarizeEarnings(records);
  const productIds = [...new Set(records.map(({ productId }) => productId))];
  return productIds
    .map((productId) => {
      const ownRecords = records.filter((record) => record.productId === productId);
      const { salesCents } = summarizeEarnings(ownRecords);
      const units = ownRecords.reduce((total, record) => total + soldUnits(record), 0);
      return { productId, units, salesCents, share: shareOf(salesCents, totalCents) };
    })
    .toSorted((a, b) => b.salesCents - a.salesCents);
}

export function salesByCustomer(records: readonly DeliveryRecord[], customers: readonly Customer[]): CustomerSales[] {
  const { salesCents: totalCents } = summarizeEarnings(records);
  return customers
    .map(({ id: customerId }) => {
      const salesCents = records.reduce((total, { sales, salePriceCents }) => {
        const units = sales.find((sale) => sale.customerId === customerId)?.soldUnits ?? 0;
        return total + units * salePriceCents;
      }, 0);
      return { customerId, salesCents, share: shareOf(salesCents, totalCents) };
    })
    .toSorted((a, b) => b.salesCents - a.salesCents);
}

export function salesBySegment(records: readonly DeliveryRecord[], customers: readonly Customer[]): SegmentSales[] {
  const totals = new Map<CustomerSegment, number>();
  for (const { customerId, salesCents } of salesByCustomer(records, customers)) {
    const { segment } = findById(customers, customerId);
    totals.set(segment, (totals.get(segment) ?? 0) + salesCents);
  }
  const { salesCents: totalCents } = summarizeEarnings(records);
  return Array.from(totals, ([segment, salesCents]) => ({
    segment,
    salesCents,
    share: shareOf(salesCents, totalCents),
  })).toSorted((a, b) => b.salesCents - a.salesCents);
}

export function averageSalesByWeekday(days: readonly DailySales[]): WeekdaySales[] {
  const usualDays = days.filter(({ deliveryDate }) => !isHoliday(deliveryDate));
  return WEEKDAYS_FROM_MONDAY.map((weekday) => {
    const sameWeekday = usualDays.filter(({ deliveryDate }) => weekdayOf(deliveryDate) === weekday);
    const totalCents = sameWeekday.reduce((total, { salesCents }) => total + salesCents, 0);
    return { weekday, averageCents: shareOf(totalCents, sameWeekday.length) };
  });
}

export function weekdayContrast(weekdays: readonly WeekdaySales[]): WeekdayContrast | null {
  const sorted = weekdays
    .filter(({ averageCents }) => averageCents > 0)
    .toSorted((a, b) => b.averageCents - a.averageCents);
  const strongest = sorted[0];
  const weakest = sorted.at(-1);
  if (!strongest || !weakest || strongest === weakest) return null;
  return { strongest, weakest, rate: strongest.averageCents / weakest.averageCents - 1 };
}

export function ingredientSpending(
  records: readonly DeliveryRecord[],
  catalog: Pick<Catalog, "products" | "ingredients">,
): IngredientSpend[] {
  const produced = records.map(({ productId, producedUnits }) => ({ productId, units: producedUnits }));
  return recipeConsumption(produced, catalog)
    .map(({ ingredientId, grams }) => ({
      ingredientId,
      costCents: Math.round(ingredientCostCents(findById(catalog.ingredients, ingredientId), grams)),
    }))
    .toSorted((a, b) => b.costCents - a.costCents);
}

export function trendBetween(previous: number, current: number): Trend | null {
  if (previous <= 0) return null;
  const rate = (current - previous) / previous;
  if (Math.abs(rate) < LEVEL_CHANGE_RATE) return { direction: "level", rate };
  return { direction: rate > 0 ? "up" : "down", rate };
}

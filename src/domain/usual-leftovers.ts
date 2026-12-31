import type { WorkDays } from "./calendar";
import { hasAnswer, recordsOfCustomer, type ReportedDelivery } from "./history";
import { leftoversByCustomer, summarizeLeftovers, type Leftovers } from "./leftovers";
import { averageUnits, usualDates } from "./planning";
import { isDoubtfulChange } from "./unusual-change";

const LEAST_UNITS_APART = 10;

export function usualLeftUnits(
  history: readonly ReportedDelivery[],
  { deliveryDate, customerId }: Omit<Leftovers, "items">,
  workDays: WorkDays,
): number {
  const answered = recordsOfCustomer(history, customerId).filter(hasAnswer);
  return averageUnits(
    usualDates(answered, deliveryDate, workDays).map(
      (date) => summarizeLeftovers(leftoversByCustomer(answered, date)).leftUnits,
    ),
  );
}

export function isFarFromUsual(usualUnits: number, leftUnits: number): boolean {
  return Math.abs(leftUnits - usualUnits) >= LEAST_UNITS_APART && isDoubtfulChange(usualUnits, leftUnits);
}

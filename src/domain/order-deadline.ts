import { bakeryClockOf, bakeryDateOf, type IsoDate } from "./calendar";
import { clockOf } from "./plant";
import type { ProductionRun } from "./production-run";

export type OrderDeadline = { closesAt: number; lateOrdersAcceptedOn: IsoDate | null };

export function haveOrdersClosed(productionDate: IsoDate, { closesAt }: OrderDeadline, now: Date): boolean {
  const today = bakeryDateOf(now);
  if (today !== productionDate) return today > productionDate;
  return bakeryClockOf(now) >= clockOf(closesAt);
}

export function asksAboutLateOrders(
  { productionDate, stage }: Pick<ProductionRun, "productionDate" | "stage">,
  deadline: OrderDeadline,
  now: Date,
): boolean {
  if (stage !== "open" || deadline.lateOrdersAcceptedOn === productionDate) return false;
  return haveOrdersClosed(productionDate, deadline, now);
}

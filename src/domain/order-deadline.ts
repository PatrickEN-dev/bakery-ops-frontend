import { bakeryDateOf, BAKERY_TIME_ZONE, type IsoDate } from "./calendar";
import { clockOf } from "./plant";
import type { ProductionRun } from "./production-run";

export type OrderDeadline = { closesAt: number; lateOrdersAcceptedOn: IsoDate | null };

const clockInTheBakery = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: BAKERY_TIME_ZONE,
});

export function haveOrdersClosed(productionDate: IsoDate, { closesAt }: OrderDeadline, now: Date): boolean {
  const today = bakeryDateOf(now);
  if (today !== productionDate) return today > productionDate;
  return clockInTheBakery.format(now) >= clockOf(closesAt);
}

export function asksAboutLateOrders(
  { productionDate, stage }: Pick<ProductionRun, "productionDate" | "stage">,
  deadline: OrderDeadline,
  now: Date,
): boolean {
  if (stage !== "open" || deadline.lateOrdersAcceptedOn === productionDate) return false;
  return haveOrdersClosed(productionDate, deadline, now);
}

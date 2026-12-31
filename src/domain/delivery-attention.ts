import { bakeryDateOf, type IsoDate, type WorkDays } from "./calendar";
import type { Customer } from "./catalog";
import type { ReportedDelivery } from "./history";
import {
  customersWithoutAnswer,
  leftoverDates,
  leftoversByCustomer,
  returnedWithDefect,
  summarizeLeftovers,
} from "./leftovers";
import { nightPath, type RecipeDifference } from "./night-path";
import { shortDeliveries, type PastNight, type ShortDelivery } from "./past-night";
import type { ProductionRun, ProductQuantity } from "./production-run";
import { isFarFromUsual, usualLeftUnits } from "./usual-leftovers";

type HighLeftovers = { customerId: string; left: ProductQuantity[]; usualUnits: number };

export type DeliveryAttention =
  | { kind: "short-delivery"; deliveries: ShortDelivery[]; night?: PastNight }
  | { kind: "above-recipe"; difference: RecipeDifference; night?: PastNight }
  | { kind: "returned-with-defect"; deliveryDate: IsoDate; customers: ReturnType<typeof returnedWithDefect> }
  | { kind: "high-leftovers"; deliveryDate: IsoDate; customers: HighLeftovers[] }
  | { kind: "no-answer"; deliveryDate: IsoDate; customers: { customerId: string }[]; isNobody: boolean };

type ClosedInput = { run: ProductionRun; nights: readonly PastNight[] };

type DeliveryInput = {
  run: ProductionRun;
  customers: readonly Customer[];
  history: readonly ReportedDelivery[];
  workDays: WorkDays;
  now: Date;
};

export function lastNightAttention({ run, nights }: ClosedInput): DeliveryAttention[] {
  const night = run.stage === "dispatched" ? undefined : nights.at(-1);
  const closed = run.stage === "dispatched" ? run : night?.run;
  if (!closed) return [];
  const deliveries = shortDeliveries(closed);
  const { above } = nightPath(closed);
  return [
    ...(deliveries.length > 0 ? [{ kind: "short-delivery" as const, deliveries, night }] : []),
    ...(above?.isLarge ? [{ kind: "above-recipe" as const, difference: above, night }] : []),
  ];
}

export function lastDeliveryAttention({ run, customers, history, workDays, now }: DeliveryInput): DeliveryAttention[] {
  const hasAnswers = (date: IsoDate) => summarizeLeftovers(leftoversByCustomer(history, date)).answeredCount > 0;
  const deliveryDate = leftoverDates(history, run.productionDate, now).find(
    (date) => date < bakeryDateOf(now) || hasAnswers(date),
  );
  if (deliveryDate === undefined) return [];
  const isKnown = ({ customerId }: { customerId: string }) => customers.some(({ id }) => id === customerId);
  const defects = returnedWithDefect(history, deliveryDate).filter(isKnown);
  const delivered = leftoversByCustomer(history, deliveryDate).filter(isKnown);
  const high = delivered
    .filter(({ customerId }) => !defects.some((returned) => returned.customerId === customerId))
    .flatMap((customer): HighLeftovers[] => {
      const { customerId, items } = customer;
      if (!items) return [];
      const usualUnits = usualLeftUnits(history, { deliveryDate, customerId }, workDays);
      const { left, leftUnits } = summarizeLeftovers([customer]);
      const isHigh = usualUnits > 0 && leftUnits > usualUnits && isFarFromUsual(usualUnits, leftUnits);
      return isHigh ? [{ customerId, left, usualUnits }] : [];
    });
  const ofTheDay = history.filter((record) => record.deliveryDate === deliveryDate);
  const silent = customersWithoutAnswer(ofTheDay)
    .map((customerId) => ({ customerId }))
    .filter(isKnown);
  const isNobody = silent.length === delivered.length;
  return [
    ...(defects.length > 0 ? [{ kind: "returned-with-defect" as const, deliveryDate, customers: defects }] : []),
    ...(high.length > 0 ? [{ kind: "high-leftovers" as const, deliveryDate, customers: high }] : []),
    ...(silent.length > 0 ? [{ kind: "no-answer" as const, deliveryDate, customers: silent, isNobody }] : []),
  ];
}

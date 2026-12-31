import { dispatchedUnits, PAST_SPECIAL_ORDERS, type ReportedDelivery } from "@/domain/history";
import {
  LOSS_CAUSES,
  USUAL_DESTINATION,
  USUAL_LEFT_OVER_DESTINATION,
  type LossCause,
  type PastLoss,
} from "@/domain/night-floor";
import type { DemoState } from "./demo-state";
import { reportedHistory } from "./leftovers";
import { pseudoRandomBetween } from "./pseudo-random";

type LossPattern = { shares: Partial<Record<LossCause, number>>; rest: PastLoss["cause"] };

const USUAL_NIGHT: LossPattern = {
  shares: { overproofed: 0.38, crushed: 0.22, burned: 0.16, other: 0.06 },
  rest: "left-over",
};
const MADE_TO_ORDER: LossPattern = { ...USUAL_NIGHT, rest: "other" };
const BAD_OVEN: LossPattern = { shares: { overproofed: 0.12 }, rest: "burned" };
const BAD_OVEN_RATE = 0.07;

export function pastLosses(state: DemoState): PastLoss[] {
  const closedDates = new Set(state.closedDeliveries.map(({ deliveryDate }) => deliveryDate));
  const fictional = reportedHistory(state).filter(({ deliveryDate }) => !closedDates.has(deliveryDate));
  return [...fictionalLosses(fictional), ...state.closedLosses];
}

export function fictionalLosses(history: readonly ReportedDelivery[]): PastLoss[] {
  return history.flatMap((record): PastLoss[] => {
    const { deliveryDate, productId, producedUnits, unitCostCents } = record;
    const lost = producedUnits - dispatchedUnits(record);
    const { shares, rest } = patternOf(record, lost);
    let left = lost;
    const known = LOSS_CAUSES.map((cause) => {
      const share = shares[cause] ?? 0;
      const units = Math.min(
        left,
        Math.round(lost * share * pseudoRandomBetween(`cause/${deliveryDate}/${productId}/${cause}`, 0.8, 1.2)),
      );
      left -= units;
      return { cause, units };
    });
    return [...known, { cause: rest, units: left }]
      .filter(({ units }) => units > 0)
      .map(({ cause, units }) => ({
        deliveryDate,
        productId,
        cause,
        destination: cause === "left-over" ? USUAL_LEFT_OVER_DESTINATION : USUAL_DESTINATION[cause],
        units,
        lossCents: units * unitCostCents,
      }));
  });
}

function patternOf(record: ReportedDelivery, lost: number): LossPattern {
  if (lost > dispatchedUnits(record) * BAD_OVEN_RATE) return BAD_OVEN;
  return record.sales.every(({ customerId }) => customerId === PAST_SPECIAL_ORDERS) ? MADE_TO_ORDER : USUAL_NIGHT;
}

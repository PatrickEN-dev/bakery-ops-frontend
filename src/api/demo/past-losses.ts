import { dispatchedUnits, type ReportedDelivery } from "@/domain/history";
import { LOSS_CAUSES, type LossCause, type PastLoss } from "@/domain/night-floor";
import type { DemoState } from "./demo-state";
import { reportedHistory } from "./leftovers";
import { pseudoRandomBetween } from "./pseudo-random";

const USUAL_SHARES: Partial<Record<LossCause, number>> = {
  overproofed: 0.38,
  crushed: 0.22,
  burned: 0.16,
  other: 0.06,
};
const BAD_OVEN_SHARES: typeof USUAL_SHARES = { burned: 0.8, overproofed: 0.12 };
const BAD_OVEN_RATE = 0.07;

export function pastLosses(state: DemoState): PastLoss[] {
  const closedDates = new Set(state.closedDeliveries.map(({ deliveryDate }) => deliveryDate));
  const fictional = reportedHistory(state).filter(({ deliveryDate }) => !closedDates.has(deliveryDate));
  return [...fictionalLosses(fictional), ...state.closedLosses];
}

function fictionalLosses(history: readonly ReportedDelivery[]): PastLoss[] {
  return history.flatMap((record): PastLoss[] => {
    const { deliveryDate, productId, producedUnits, unitCostCents } = record;
    const shipped = dispatchedUnits(record);
    const lost = producedUnits - shipped;
    const shares = lost > shipped * BAD_OVEN_RATE ? BAD_OVEN_SHARES : USUAL_SHARES;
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
    return [...known, { cause: "left-over" as const, units: left }]
      .filter(({ units }) => units > 0)
      .map(({ cause, units }) => ({ deliveryDate, productId, cause, units, lossCents: units * unitCostCents }));
  });
}

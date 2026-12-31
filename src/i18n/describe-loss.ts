import type { Product } from "@/domain/catalog";
import type { BreadLoss, PastLoss } from "@/domain/night-floor";
import type { ProductQuantity } from "@/domain/production-run";
import { describeQuantities } from "./describe-quantities";
import type { Localization } from "./localization";

type Cause = PastLoss["cause"];

export function lossCauseNames({ messages }: Pick<Localization, "messages">): Record<Cause, string> {
  const { causes, leftOver } = messages.shopFloor.loss;
  return { ...causes, "left-over": leftOver };
}

export function describeLoss(
  localization: Localization,
  cause: Cause,
  quantities: readonly ProductQuantity[],
  products: readonly Product[],
): string {
  return localization.messages.shopFloor.loss.row(
    describeQuantities(localization, quantities, products),
    lossCauseNames(localization)[cause],
  );
}

export function describeDestination(
  { messages }: Pick<Localization, "messages">,
  { destination, decision }: Pick<BreadLoss, "destination" | "decision">,
): string {
  const { loss, nightRecords } = messages.shopFloor;
  return decision ? nightRecords.blocked.outcomes[decision.outcome] : loss.destinations[destination];
}

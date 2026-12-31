import type { Product } from "@/domain/catalog";
import type { BreadLoss, LossDestination, PastLoss } from "@/domain/night-floor";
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

export function describeLossCauses(
  localization: Localization,
  losses: readonly { cause: Cause; lossCents: number }[],
): string {
  const names = lossCauseNames(localization);
  return listWithValues(
    localization,
    losses.map(({ cause, lossCents }) => ({ name: names[cause], lossCents })),
  );
}

export function describeLossDestinations(
  localization: Localization,
  losses: readonly { destination: LossDestination; lossCents: number }[],
): string {
  const { destinations } = localization.messages.shopFloor.loss;
  return listWithValues(
    localization,
    losses.map(({ destination, lossCents }) => ({ name: destinations[destination], lossCents })),
  );
}

function listWithValues(
  { messages, format }: Localization,
  losses: readonly { name: string; lossCents: number }[],
): string {
  return format.list(
    losses.map(({ name, lossCents }) => messages.nightScores.withValue(name, format.wholePrice(lossCents))),
  );
}

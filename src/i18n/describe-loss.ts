import type { Product } from "@/domain/catalog";
import type { PastLoss } from "@/domain/night-floor";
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

import type { Product } from "@/domain/catalog";
import type { NightStep } from "@/domain/night-steps";
import { totalGrams, type ProductionRun } from "@/domain/production-run";
import { describeQuantities } from "./describe-quantities";
import type { Localization } from "./localization";

export function describeFinishedStep(
  localization: Localization,
  run: ProductionRun,
  step: NightStep,
  products: readonly Product[],
): string | null {
  const { messages, format } = localization;
  const text = messages.production;
  if (step === "open" && "picked" in run) return text.pickingDone(format.kilograms(totalGrams(run.picked)));
  if (step === "picked" && "produced" in run) return describeQuantities(localization, run.produced, products);
  if (step === "produced" && "dispatched" in run) {
    return text.dispatchDone(describeQuantities(localization, run.dispatched, products));
  }
  return null;
}

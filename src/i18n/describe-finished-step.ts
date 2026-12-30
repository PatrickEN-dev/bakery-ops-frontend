import type { NightStep } from "@/domain/night-steps";
import { totalGrams, totalUnits, type ProductionRun } from "@/domain/production-run";
import { describeUnits } from "./describe-units";
import type { Localization } from "./localization";

export function describeFinishedStep(localization: Localization, run: ProductionRun, step: NightStep): string | null {
  const { messages, format } = localization;
  const text = messages.production;
  if (step === "open" && "picked" in run) return text.pickingDone(format.kilograms(totalGrams(run.picked)));
  if (step === "picked" && "produced" in run) {
    const units = totalUnits(run.produced);
    return text.productionDone(units, describeUnits(localization, units));
  }
  if (step === "produced" && "dispatched" in run) {
    return text.dispatchDone(describeUnits(localization, totalUnits(run.dispatched)));
  }
  return null;
}

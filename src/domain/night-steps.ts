import type { ProductionRun } from "./production-run";

export const NIGHT_STEPS = ["open", "picked", "produced"] as const;

export type NightStep = (typeof NIGHT_STEPS)[number];

type StepState = "done" | "current" | "later";

export function nightSteps(stage: ProductionRun["stage"]): { step: NightStep; state: StepState }[] {
  const current = stage === "dispatched" ? NIGHT_STEPS.length : NIGHT_STEPS.indexOf(stage);
  const stateAt = (index: number) => {
    if (index === current) return "current";
    return index < current ? "done" : "later";
  };
  return NIGHT_STEPS.map((step, index) => ({ step, state: stateAt(index) }));
}

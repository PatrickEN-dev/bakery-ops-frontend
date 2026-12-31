import type { CartOnTheFloor } from "./carts-on-the-floor";
import type { NightFloor, Signature } from "./night-floor";
import type { ProductionRun } from "./production-run";

export const NIGHT_STEPS = ["open", "picked", "produced"] as const;

export type NightStep = (typeof NIGHT_STEPS)[number];

type StepState = "done" | "current" | "later";

export type WrittenRacks = { total: number; unwritten: number };

const SIGNED_STEPS: Record<NightStep, Signature["step"]> = {
  open: "picking",
  picked: "production",
  produced: "dispatch",
};

export function nightSteps(stage: ProductionRun["stage"]): { step: NightStep; state: StepState }[] {
  const current = stage === "dispatched" ? NIGHT_STEPS.length : NIGHT_STEPS.indexOf(stage);
  const stateAt = (index: number) => {
    if (index === current) return "current";
    return index < current ? "done" : "later";
  };
  return NIGHT_STEPS.map((step, index) => ({ step, state: stateAt(index) }));
}

export function signerOf({ signatures }: Pick<NightFloor, "signatures">, step: NightStep): string | null {
  return signatures.find((signature) => signature.step === SIGNED_STEPS[step])?.by ?? null;
}

export function withoutSignature(floor: NightFloor, step: NightStep): NightFloor {
  return { ...floor, signatures: floor.signatures.filter((signature) => signature.step !== SIGNED_STEPS[step]) };
}

export function withSignature(floor: NightFloor, step: NightStep, by: string): NightFloor {
  const unsigned = withoutSignature(floor, step);
  const name = by.trim();
  if (name === "") return unsigned;
  return { ...unsigned, signatures: [...unsigned.signatures, { step: SIGNED_STEPS[step], by: name }] };
}

export function writtenRacks(
  racks: readonly Pick<CartOnTheFloor, "readings" | "leftColdAt" | "losses">[],
): WrittenRacks {
  const unwritten = racks.filter(
    ({ readings, leftColdAt, losses }) => readings.length === 0 && leftColdAt === null && losses.length === 0,
  );
  return { total: racks.length, unwritten: unwritten.length };
}

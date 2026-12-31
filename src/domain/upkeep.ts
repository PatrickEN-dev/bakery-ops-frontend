import type { BakeNight } from "./bake-nights";
import { addDays, type IsoDate } from "./calendar";

export const UPKEEP_TASKS = ["oven-service", "cold-room-cleaning"] as const;

export type UpkeepTask = (typeof UPKEEP_TASKS)[number];

export type Upkeep = { task: UpkeepTask; everyDays: number; doneOn: IsoDate[] };

export const MAX_UPKEEP_DAYS = 365;

export function dueOn({ doneOn, everyDays }: Upkeep): IsoDate | null {
  const last = doneOn.at(-1);
  return last === undefined ? null : addDays(last, everyDays);
}

export function overdueUpkeep(upkeep: readonly Upkeep[], today: IsoDate): { upkeep: Upkeep; dueOn: IsoDate | null }[] {
  return upkeep.map((one) => ({ upkeep: one, dueOn: dueOn(one) })).filter(({ dueOn: due }) => isOverdue(due, today));
}

export function isOverdue(due: IsoDate | null, today: IsoDate): boolean {
  return due === null || due < today;
}

export function lightestNight(nights: readonly BakeNight[]): BakeNight | null {
  const [lightest, ...others] = nights.toSorted((a, b) => a.units - b.units);
  return lightest && others.length > 0 ? lightest : null;
}

import type { SaveUpkeep } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { addDays, bakeryDateOf, isRealDate, type IsoDate } from "@/domain/calendar";
import { MAX_UPKEEP_DAYS, type Upkeep } from "@/domain/upkeep";
import { requireWholeNumber, type DemoState } from "./demo-state";

export function initialUpkeep(productionDate: IsoDate): Upkeep[] {
  const daysAgo = (...days: number[]) => days.map((count) => addDays(productionDate, -count));
  return [
    { task: "oven-service", everyDays: 30, doneOn: daysAgo(49, 19) },
    { task: "cold-room-cleaning", everyDays: 7, doneOn: daysAgo(17, 10, 3) },
  ];
}

export function saveUpkeep(state: DemoState, { before, after }: SaveUpkeep, now: Date): DemoState {
  const stored = state.upkeep.find(({ task }) => task === before.task);
  if (!stored || after.task !== before.task) throw new ApiError("unknown-item");
  if (JSON.stringify(stored) !== JSON.stringify(before)) throw new ApiError("stale-values");
  requireWholeNumber(after.everyDays, MAX_UPKEEP_DAYS);
  if (after.everyDays === 0) throw new ApiError("incomplete-item");
  const today = bakeryDateOf(now);
  const isInOrder = after.doneOn.every(
    (date, index) => isRealDate(date) && date <= today && date > (after.doneOn[index - 1] ?? ""),
  );
  if (!isInOrder) throw new ApiError("invalid-number");
  return { ...state, upkeep: state.upkeep.map((one) => (one === stored ? after : one)) };
}

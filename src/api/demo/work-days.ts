import type { SaveWorkDays } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { DAYS_PER_WEEK } from "@/domain/calendar";
import { notesOnNewNights } from "@/domain/planning";
import { nextNightAfter } from "@/domain/production-run";
import { canBeUsed, isSameWorkDays } from "@/domain/work-days";
import { requireWholeNumber, type DemoState } from "./demo-state";

export function saveWorkDays(state: DemoState, { before, after }: SaveWorkDays): DemoState {
  if (!isSameWorkDays(state.workDays, before)) throw new ApiError("stale-values");
  for (const weekday of after.restWeekdays) requireWholeNumber(weekday, DAYS_PER_WEEK - 1);
  if (new Set(after.restWeekdays).size < after.restWeekdays.length) throw new ApiError("unknown-item");
  if (!canBeUsed(after, nextNightAfter(state.run))) throw new ApiError("unknown-item");
  const { planNotes, planAdjustments: adjustments } = state;
  return { ...state, workDays: after, planNotes: notesOnNewNights({ planNotes, adjustments }, { before, after }) };
}

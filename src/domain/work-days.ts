import { DAYS_PER_WEEK, isRealDate, weekdayOf, type IsoDate, type WorkDays } from "./calendar";

export type DateProblem = "no-date" | "repeated-date" | "next-night";

export type WeekProblem = "no-night" | "next-night";

export function isSameWorkDays(one: WorkDays, other: WorkDays): boolean {
  return JSON.stringify(one) === JSON.stringify(other);
}

export function weekProblem({ restWeekdays }: WorkDays, nextNight: IsoDate): WeekProblem | null {
  if (restWeekdays.length === DAYS_PER_WEEK) return "no-night";
  return restWeekdays.includes(weekdayOf(nextNight)) ? "next-night" : null;
}

export function dateProblem({ otherDates }: WorkDays, index: number, nextNight: IsoDate): DateProblem | null {
  const other = otherDates[index];
  if (!other || !isRealDate(other.date)) return "no-date";
  if (otherDates.slice(0, index).some(({ date }) => date === other.date)) return "repeated-date";
  return other.isClosed && other.date === nextNight ? "next-night" : null;
}

export function canBeUsed(workDays: WorkDays, nextNight: IsoDate): boolean {
  const hasGoodDates = workDays.otherDates.every((_, index) => dateProblem(workDays, index, nextNight) === null);
  return weekProblem(workDays, nextNight) === null && hasGoodDates;
}

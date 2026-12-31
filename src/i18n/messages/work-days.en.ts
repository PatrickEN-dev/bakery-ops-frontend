import type { DateProblem, WeekProblem } from "@/domain/work-days";

const problems: Record<DateProblem | WeekProblem, (nextNight: string) => string> = {
  "no-night": () => "Choose at least one night.",
  "next-night": (night) =>
    `The night of ${night} has to happen: the bread of the open night only lasts until that day.`,
  "no-date": () => "Choose the date.",
  "repeated-date": () => "This date is already on the list.",
};

export const workDaysEn = {
  title: "Production days",
  weekdays: "Nights with production",
  rule: "Each night bakes for the next day, and for the days without production that come after it.",
  otherDates: "Other dates",
  alwaysClosed: "On December 25 and January 1 there is never production.",
  date: "Date",
  kind: "On this date",
  kinds: { closed: "There is no production", holiday: "It is a holiday in the city" },
  problems,
  addDate: "Add a date",
  removeDate: (date: string) => `Take ${date} off the list`,
  removeEmpty: "Take this date off the list",
  startsOn: (night: string) => `It counts from the night of ${night} on. The open night does not change.`,
  save: "Save production days",
  saved: "Production days saved.",
};

export type WorkDaysMessages = typeof workDaysEn;

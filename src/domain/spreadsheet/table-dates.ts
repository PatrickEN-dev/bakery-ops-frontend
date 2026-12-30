import { coveredDeliveries, previousProductionDate, type IsoDate } from "../calendar";
import type { DataKind } from "../data-change";
import type { ImportContext } from "./import-context";
import type { Ask, Question } from "./questions";
import type { Layout } from "./recognition";
import type { Section } from "./sections";
import { cellText, type SheetRow } from "./sheet";
import type { Failure } from "./stored-value";
import { headingDate, type Column, type Table } from "./tables";
import {
  dateAmong,
  dateOrderOf,
  hasAmount,
  isOneOf,
  rangeOf,
  readDate,
  type DateOrder,
  type DateRange,
  type DateReading,
  type StatedDates,
} from "./values";

type DayReader = (
  cells: SheetRow["cells"],
  column: Column,
  section: Section,
) => { day: IsoDate | null; isWaiting: boolean } | Failure | null;

export function createDayReader(
  table: Table,
  layout: Layout,
  kind: DataKind,
  context: ImportContext,
  ask: Ask,
): DayReader {
  const { words, current, plannedDeliveries } = context;
  const isAcross = layout.across === "date";
  const dateColumn = isAcross ? undefined : (layout.dates ?? layout.bakeDates);
  const { productionDate } = current.run;
  const orderDates = isAcross || layout.dates ? coveredDeliveries(productionDate) : [productionDate];
  const allowed = kind === "orders" ? orderDates : plannedDeliveries.map(({ deliveryDate }) => deliveryDate);
  const readings = ownDates(table, layout, context);
  const hasAllowedDay = (order: DateOrder) => readings.some((reading) => reading && dateAmong(reading, allowed, order));
  const knownOrder = dateOrderOf(readings);
  const isDoubtful = knownOrder === null && !hasAllowedDay("dayFirst") && hasAllowedDay("monthFirst");
  const bakeAnswers = new Map(
    table.sections.map((section) => {
      const question = kind === "orders" ? bakeQuestion(table, section, layout, readings, context) : null;
      const isUsed = section.rows.some(({ cells }) => table.columns.some(({ index }) => hasAmount(cells[index])));
      return [section, question && isUsed ? ask(question) : "yes"];
    }),
  );

  return (cells, { heading }, section) => {
    const answer = bakeAnswers.get(section);
    if (answer === "no") return { failure: "other-bake", detail: section.dates.map(({ text }) => text).join(", ") };
    const isWaiting = answer === undefined;
    if (!isAcross && !dateColumn) return { day: null, isWaiting };

    const cell = dateColumn ? cells[dateColumn.index] : heading;
    const reading = readDate(cell, words);
    if (!reading) return { failure: "unreadable-date", detail: cellText(cell) };
    let order = knownOrder ?? "dayFirst";
    if (isDoubtful && reading.kind === "date" && reading.dayFirst && reading.monthFirst) {
      const chosen = ask({
        id: `dates/${table.id}`,
        type: "date-order",
        sheetName: table.sheetName,
        dayFirst: reading.dayFirst.monthAndDay,
        monthFirst: reading.monthFirst.monthAndDay,
      });
      if (chosen === undefined) return null;
      if (chosen === "monthFirst") order = chosen;
    }
    const day = dateAmong(reading, allowed, order);
    return day
      ? { day, isWaiting }
      : { failure: kind === "orders" ? "other-bake" : "other-week", detail: cellText(cell) };
  };
}

export function withBakeDay(table: Table, layout: Layout, kind: DataKind, { words, current }: ImportContext): Layout {
  const { dates } = layout;
  if (kind !== "orders" || !dates) return layout;
  const readings = table.rows.flatMap(({ cells }) => readDate(cells[dates.index], words) ?? []);
  const isBakeDay = readings.length > 0 && readings.every((reading) => isOneOf(reading, [current.run.productionDate]));
  return isBakeDay ? { ...layout, dates: undefined, bakeDates: dates } : layout;
}

export function isStockOfAnotherDay(table: Table, layout: Layout, context: ImportContext): boolean {
  const { productionDate } = context.current.run;
  const recent = recentDays(productionDate);
  const inRows = ownDates(table, layout, context).filter((reading) => reading?.kind === "date");
  const isRecent = datedTitles(table).every(({ dates }) => {
    const range = rangeOf(dates, yearOf(productionDate));
    return range ? includesAny(range, recent) : dates.some((date) => isOneOf(date, recent));
  });
  return !isRecent || !inRows.every((reading) => isOneOf(reading, recent));
}

export function isPlanOfAnotherWeek(table: Table, layout: Layout, context: ImportContext): boolean {
  const { current, plannedDeliveries } = context;
  const days = plannedDeliveries.map(({ deliveryDate }) => deliveryDate);
  const titles = datedTitles(table);
  const isDated = hasFullDate(ownDates(table, layout, context));
  return titles.length > 0 && !isDated && !areAbout(titles, days, current.run.productionDate);
}

function bakeQuestion(
  { sheetName }: Table,
  { dates }: Section,
  layout: Layout,
  ownReadings: readonly (DateReading | null)[],
  { current }: ImportContext,
): Question | null {
  const { productionDate } = current.run;
  if (layout.bakeDates?.meaning === "bakeDate") return null;
  const deliveries = coveredDeliveries(productionDate);
  const hasOwnDays = layout.dates !== undefined || layout.across === "date";
  const titles = hasOwnDays ? withFullDates(dates) : dates;
  const saysTheDay = titles.some(
    (title) => !rangeOf(title.dates, yearOf(productionDate)) && title.dates.some((date) => isOneOf(date, deliveries)),
  );
  const isAnswered = hasOwnDays
    ? titles.length === 0 || hasFullDate(ownReadings) || areAbout(titles, deliveries, productionDate)
    : saysTheDay;
  if (isAnswered) return null;
  const texts = titles.map(({ text }) => text);
  return titles.length === 0
    ? { id: "which-bake", type: "which-bake", stated: null }
    : { id: ["which-bake", sheetName, ...texts].join("/"), type: "which-bake", stated: { sheetName, dates: texts } };
}

function areAbout(titles: readonly StatedDates[], days: readonly IsoDate[], productionDate: IsoDate): boolean {
  const ranges = titles.flatMap(({ dates }) => rangeOf(dates, yearOf(productionDate)) ?? []);
  if (ranges.length > 0) return ranges.some((range) => includesAny(range, days));
  const accepted = [...days, ...recentDays(productionDate)];
  return titles.some(({ dates }) => dates.some((date) => isOneOf(date, accepted)));
}

function datedTitles({ sections }: Table): StatedDates[] {
  return withFullDates(sections.flatMap(({ dates }) => dates));
}

function withFullDates(titles: readonly StatedDates[]): StatedDates[] {
  return titles.filter(({ dates }) => hasFullDate(dates));
}

function hasFullDate(readings: readonly (DateReading | null)[]): boolean {
  return readings.some((reading) => reading?.kind === "date");
}

function ownDates(table: Table, layout: Layout, { words }: ImportContext): (DateReading | null)[] {
  if (layout.across === "date") return table.columns.map((column) => headingDate(column, words));
  const column = layout.dates ?? layout.bakeDates;
  return column ? table.rows.map(({ cells }) => readDate(cells[column.index], words)) : [];
}

function recentDays(productionDate: IsoDate): IsoDate[] {
  const previousDate = previousProductionDate(productionDate);
  return [previousDate, ...coveredDeliveries(previousDate)];
}

function includesAny({ from, to }: DateRange, days: readonly IsoDate[]): boolean {
  return days.some((day) => from <= day && day <= to);
}

function yearOf(date: IsoDate): string {
  return date.slice(0, 4);
}

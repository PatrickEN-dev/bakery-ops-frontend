import { coveredDeliveries, previousProductionDate, type IsoDate } from "../calendar";
import type { DataKind } from "../data-change";
import type { ImportContext, ReadingContext } from "./import-context";
import type { Ask } from "./questions";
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
  mayBeOneOf,
  rangeOf,
  readDate,
  weeksFrom,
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
  context: ReadingContext,
  ask: Ask,
): DayReader {
  const { words, current, plannedDeliveries } = context;
  const isAcross = layout.across === "date";
  const dateColumn = isAcross ? undefined : (layout.dates ?? layout.bakeDates);
  const { productionDate } = current.run;
  const deliveries = coveredDeliveries(productionDate);
  const orderDates = hasOwnDays(layout) ? deliveries : [productionDate];
  const allowed = kind === "orders" ? orderDates : plannedDeliveries.map(({ deliveryDate }) => deliveryDate);
  const readings = ownDates(table, layout, context);
  const hasAllowedDay = (order: DateOrder) => readings.some((reading) => reading && dateAmong(reading, allowed, order));
  const knownOrder = dateOrderOf(readings);
  const isDoubtful = knownOrder === null && !hasAllowedDay("dayFirst") && hasAllowedDay("monthFirst");
  const daysOf = new Map(
    table.sections.map((section) => {
      const isOrder = kind === "orders" && hasNumbers(table, section);
      return [
        section,
        {
          isThisBake: isOrder ? askAboutBake(table, section, layout, readings, context, ask) : "yes",
          inItsWeek: daysInWeekOf(section, allowed, productionDate),
          stated: onlyDeliveryOf(section, deliveries),
        },
      ];
    }),
  );

  return (cells, { heading }, section) => {
    const { isThisBake, inItsWeek = allowed, stated = null } = daysOf.get(section) ?? {};
    if (isThisBake === "no") return { failure: "other-bake", detail: section.dates.map(({ text }) => text).join(", ") };
    const isWaiting = isThisBake === undefined;
    if (!isAcross && !dateColumn) return { day: stated, isWaiting };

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
    const day = dateAmong(reading, reading.kind === "weekday" ? inItsWeek : allowed, order);
    if (!day) return { failure: kind === "orders" ? "other-bake" : "other-week", detail: cellText(cell) };
    return { day: kind === "orders" && !hasOwnDays(layout) ? stated : day, isWaiting };
  };
}

export function withBakeDay(table: Table, layout: Layout, kind: DataKind, { words, current }: ImportContext): Layout {
  const { dates } = layout;
  if (kind !== "orders" || !dates) return layout;
  const readings = table.rows.flatMap(({ cells }) => readDate(cells[dates.index], words) ?? []);
  const isBakeDay = readings.length > 0 && readings.every((reading) => isOneOf(reading, [current.run.productionDate]));
  return isBakeDay ? { ...layout, dates: undefined, bakeDates: dates } : layout;
}

export function statesBake(table: Table, productionDate: IsoDate): boolean {
  return table.sections.some((section) => hasNumbers(table, section) && saysTheBake(section.dates, productionDate));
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

function askAboutBake(
  { sheetName }: Table,
  { dates }: Section,
  layout: Layout,
  ownReadings: readonly (DateReading | null)[],
  { current, isBakeStated }: ReadingContext,
  ask: Ask,
): string | undefined {
  const { productionDate } = current.run;
  if (layout.bakeDates?.meaning === "bakeDate") return "yes";
  const deliveries = coveredDeliveries(productionDate);
  const titles = hasOwnDays(layout) ? withFullDates(dates) : dates;
  const isAnswered = hasOwnDays(layout)
    ? titles.length === 0 || hasFullDate(ownReadings) || areAbout(titles, deliveries, productionDate)
    : saysTheBake(titles, productionDate);
  if (isAnswered) return "yes";
  if (titles.length === 0) return ask({ id: "which-bake", type: "which-bake", stated: null });
  const mayBeThisBake = titles.some((title) => {
    const range = rangeOf(title.dates, yearOf(productionDate));
    if (range) return includesAny(range, deliveries);
    return title.dates.length === 0 || title.dates.some((date) => mayBeOneOf(date, deliveries));
  });
  if (isBakeStated && !mayBeThisBake) return "no";
  const texts = titles.map(({ text }) => text);
  return ask({
    id: ["which-bake", sheetName, ...texts].join("/"),
    type: "which-bake",
    stated: { sheetName, dates: texts },
  });
}

function saysTheBake(titles: readonly StatedDates[], productionDate: IsoDate): boolean {
  const deliveries = coveredDeliveries(productionDate);
  return titles.some(
    ({ dates }) => !rangeOf(dates, yearOf(productionDate)) && dates.some((date) => isOneOf(date, deliveries)),
  );
}

function onlyDeliveryOf({ dates }: Section, deliveries: readonly IsoDate[]): IsoDate | null {
  const stated = deliveries.filter((day) => dates.some((title) => title.dates.some((date) => isOneOf(date, [day]))));
  const [day] = stated;
  return stated.length === 1 && day ? day : null;
}

function daysInWeekOf({ dates }: Section, days: readonly IsoDate[], productionDate: IsoDate): readonly IsoDate[] {
  const weeks = dates.flatMap((title) => weeksFrom(title.dates, yearOf(productionDate)));
  const inTheWeek = days.filter((day) => weeks.some((week) => includesAny(week, [day])));
  return inTheWeek.length > 0 ? inTheWeek : days;
}

function areAbout(titles: readonly StatedDates[], days: readonly IsoDate[], productionDate: IsoDate): boolean {
  const ranges = titles.flatMap(({ dates }) => rangeOf(dates, yearOf(productionDate)) ?? []);
  if (ranges.length > 0) return ranges.some((range) => includesAny(range, days));
  const accepted = [...days, ...recentDays(productionDate)];
  return titles.some(({ dates }) => dates.some((date) => isOneOf(date, accepted)));
}

function hasOwnDays({ across, dates }: Layout): boolean {
  return across === "date" || dates !== undefined;
}

function hasNumbers({ columns }: Table, { rows }: Section): boolean {
  return rows.some(({ cells }) => columns.some(({ index }) => hasAmount(cells[index])));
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

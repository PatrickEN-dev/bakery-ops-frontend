import { coveredDeliveries, type IsoDate } from "../calendar";
import type { DataKind, DatedKind } from "../data-change";
import type { ImportContext, ReadingContext } from "./import-context";
import { compareDays, daysInWeeks, expectedDays, otherPeriods, otherYears, type ExpectedDays } from "./objections";
import type { Ask } from "./questions";
import type { Layout } from "./recognition";
import type { Section } from "./sections";
import { cellText, writtenValue, type Cell, type SheetRow } from "./sheet";
import { daysIn, roleOf, type StatedDay } from "./statements";
import type { Failure } from "./stored-value";
import { headingDate, type Column, type Table } from "./tables";
import {
  dateAmong,
  dateOrderOf,
  isOneOf,
  mayBeOneOf,
  readDate,
  type DateOrder,
  type DateReading,
  type MonthAndDay,
} from "./values";
import { mentions } from "./words";

export type DayReader = (
  cells: SheetRow["cells"],
  column: Column,
  section: Section,
) => { day: IsoDate | null; isWaiting: boolean } | Failure | null;

type Stated = { answer: string | undefined; days: readonly StatedDay[] };

const FAILURES = { orders: "other-bake", plan: "other-week", stock: "other-count" } as const;

export function createDayReader(
  table: Table,
  layout: Layout,
  amounts: readonly Column[],
  kind: DatedKind,
  context: ReadingContext,
  ask: Ask,
): DayReader {
  const { words, current, statedKinds } = context;
  const { productionDate } = current.run;
  const deliveries = coveredDeliveries(productionDate);
  const isAcross = layout.across === "date" && kind !== "stock";
  const dateColumn = isAcross || kind === "stock" ? undefined : (layout.dates ?? layout.bakeDates);
  const readings = ownDates(table, layout, context);
  const expected = expectedIn(table, layout, kind, context);
  const titles = [...table.titles.texts, ...(layout.across === null ? amounts.map(({ title }) => title) : [])];
  const others = [
    ...otherYears(table.titles, readings, expected),
    ...(hasFullDate(readings) ? [] : otherPeriods(titles, expected, words)),
  ];
  const allowed = kind === "orders" && !hasOwnDays(layout) ? [productionDate] : expected.days;
  const isDated =
    kind !== "stock" && ((hasOwnDays(layout) && hasFullDate(readings)) || layout.bakeDates?.meaning === "bakeDate");
  const unusedDays = table.columns.filter((column) => !amounts.includes(column) && headingDate(column, words) !== null);
  const daysInTitle = [
    ...(isAcross ? [] : amounts.flatMap(({ heading }) => daysIn([heading], words))),
    ...unusedDays.flatMap(({ heading }) => daysIn([heading], words)).map((day) => ({ ...day, dates: [] })),
  ];
  const daysInRow = rowDayReader(table, layout, amounts, kind, context);
  const statedIn = new Map<Section, Stated>();

  const hasAllowedDay = (order: DateOrder) => readings.some((reading) => reading && dateAmong(reading, allowed, order));
  const knownOrder = dateOrderOf(readings);
  const isDoubtful = knownOrder === null && !hasAllowedDay("dayFirst") && hasAllowedDay("monthFirst");

  function answerAbout(days: readonly StatedDay[]): string | undefined {
    const { answer, quoted } = isDated
      ? { answer: "yes" as const, quoted: [] }
      : compareDays(days, expected, statedKinds.has(kind));
    if (answer === "no" || (answer === "yes" && others.length === 0)) return answer;
    const stated = [...new Set([...others, ...(answer === "ask" ? quoted.map(({ text }) => text) : [])])];
    if (stated.length === 0) return ask({ id: "which-bake", type: "which-bake" });
    const { sheetName } = table;
    return ask({
      id: ["stated-day", kind, sheetName, ...stated].join("/"),
      type: "stated-day",
      kind,
      sheetName,
      stated,
    });
  }

  function statedFor(section: Section, cells: SheetRow["cells"]): Stated {
    const known = statedIn.get(section);
    const inRow = kind === "stock" ? [] : daysInRow(cells);
    if (known && inRow.length === 0) return known;
    const inRows = kind === "stock" ? section.rows.flatMap((row) => daysInRow(row.cells)) : inRow;
    const days = [...section.days, ...daysInTitle, ...inRows];
    const stated = { answer: answerAbout(days), days };
    if (inRow.length === 0) statedIn.set(section, stated);
    return stated;
  }

  return (cells, { heading }, section) => {
    const { answer, days } = statedFor(section, cells);
    if (answer === "no")
      return { failure: FAILURES[kind], detail: [...new Set(days.map(({ text }) => text))].join(", ") };
    const isWaiting = answer === undefined;
    if (kind === "stock") return { day: null, isWaiting };
    const statedDay = onlyDeliveryOf(days, deliveries);
    if (!isAcross && !dateColumn) return { day: statedDay, isWaiting };

    const cell = dateColumn ? cells[dateColumn.index] : heading;
    const reading = readDate(cell, words);
    if (!reading) return { failure: "unreadable-date", detail: writtenValue(cell) };
    let order = knownOrder ?? "dayFirst";
    if (isDoubtful && reading.kind === "date" && reading.dayFirst && reading.monthFirst) {
      const chosen = askDateOrder(table, reading.dayFirst.monthAndDay, reading.monthFirst.monthAndDay, ask);
      if (chosen === undefined) return null;
      if (chosen === "monthFirst") order = chosen;
    }
    const inTheWeek = daysInWeeks(days, expected);
    const isNamed = reading.kind === "weekday" && hasOwnDays(layout) && inTheWeek.length > 0;
    const day = dateAmong(reading, isNamed ? inTheWeek : allowed, order);
    if (!day) return { failure: FAILURES[kind], detail: writtenValue(cell) };
    return { day: kind === "orders" && !hasOwnDays(layout) ? statedDay : day, isWaiting };
  };
}

export function askDateOrder(
  { id, sheetName }: Table,
  dayFirst: MonthAndDay,
  monthFirst: MonthAndDay,
  ask: Ask,
): string | undefined {
  return ask({ id: `dates/${id}`, type: "date-order", sheetName, dayFirst, monthFirst });
}

export function withBakeDay(table: Table, layout: Layout, kind: DataKind, { words, current }: ImportContext): Layout {
  const { dates } = layout;
  if (kind !== "orders" || !dates) return layout;
  const readings = table.rows.flatMap(({ cells }) => readDate(cells[dates.index], words) ?? []);
  const isBakeDay = readings.length > 0 && readings.every((reading) => isOneOf(reading, [current.run.productionDate]));
  return isBakeDay ? { ...layout, dates: undefined, bakeDates: dates } : layout;
}

export function statesItsDays(table: Table, layout: Layout, kind: DatedKind, context: ImportContext): boolean {
  const expected = expectedIn(table, layout, kind, context);
  return table.sections.some((section) => compareDays(section.days, expected).isVouched);
}

function expectedIn(table: Table, layout: Layout, kind: DatedKind, context: ImportContext): ExpectedDays {
  const readings = ownDates(table, layout, context);
  return expectedDays(kind, readings, kind !== "stock" && hasOwnDays(layout) && !hasFullDate(readings), context);
}

function rowDayReader(
  { columns }: Table,
  layout: Layout,
  amounts: readonly Column[],
  kind: DatedKind,
  { words, plannedDeliveries }: ImportContext,
): (cells: SheetRow["cells"]) => StatedDay[] {
  const { delivery } = words.dayRoles;
  const usedForDays = layout.across === "date" || kind === "stock" ? [] : [layout.dates ?? layout.bakeDates];
  const used = [...Object.values(layout.names), ...usedForDays, layout.units, ...amounts];
  const others = columns.filter((column) => !used.includes(column));
  const isForDays = (column: Column) =>
    column === layout.dates ||
    column === layout.bakeDates ||
    column.title === "" ||
    roleOf(column.title, words) !== null;
  const forDays = others.filter(isForDays);
  const forNotes = others.filter((column) => column.meaning === "ignored");
  const laterDays = plannedDeliveries.map(({ deliveryDate }) => deliveryDate);
  const isLater = ({ dates }: StatedDay) => dates.some((date) => date.kind === "date" && mayBeOneOf(date, laterDays));
  const daysInNote = (cell: Cell | undefined) => {
    const days = daysIn([cell], words);
    return mentions(cellText(cell), delivery) ? days : days.filter(isLater);
  };
  return (cells) => [
    ...forDays.flatMap(({ index, heading }) => daysIn([heading, cells[index]], words)),
    ...forNotes.flatMap(({ index }) => daysInNote(cells[index])),
  ];
}

function onlyDeliveryOf(days: readonly StatedDay[], deliveries: readonly IsoDate[]): IsoDate | null {
  const dates = days.filter(({ role }) => role !== "writtenOn").flatMap((stated) => stated.dates);
  const [day, ...others] = deliveries.filter((delivery) => dates.some((date) => mayBeOneOf(date, [delivery])));
  return day && others.length === 0 ? day : null;
}

function hasOwnDays({ across, dates }: Layout): boolean {
  return across === "date" || dates !== undefined;
}

function hasFullDate(readings: readonly (DateReading | null)[]): boolean {
  return readings.some((reading) => reading?.kind === "date");
}

function ownDates(table: Table, layout: Layout, { words }: ImportContext): (DateReading | null)[] {
  if (layout.across === "date") return table.columns.map((column) => headingDate(column, words));
  const column = layout.dates ?? layout.bakeDates;
  return column ? table.rows.map(({ cells }) => readDate(cells[column.index], words)) : [];
}

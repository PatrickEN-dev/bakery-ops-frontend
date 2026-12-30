import { coveredDeliveries, previousProductionDate, type IsoDate } from "../calendar";
import type { DataKind } from "../data-change";
import type { ImportContext } from "./import-context";
import type { Ask } from "./questions";
import type { Layout } from "./recognition";
import { cellText, type Cell, type SheetRow } from "./sheet";
import type { Failure } from "./stored-value";
import { headingDate, type Column, type Table } from "./tables";
import { dateAmong, dateOrderOf, isOneOf, readDate, type DateOrder, type DateReading } from "./values";
import type { SpreadsheetWords } from "./words";

export type DayReader = (cells: SheetRow["cells"], column: Column) => { day: IsoDate | null } | Failure | null;

export function createDayReader(
  table: Table,
  layout: Layout,
  kind: DataKind,
  { words, current, plannedDeliveries }: ImportContext,
  ask: Ask,
): DayReader {
  const isAcross = layout.across === "date";
  const dateColumn = isAcross ? undefined : (layout.dates ?? layout.bakeDates);
  if (!isAcross && !dateColumn) return () => ({ day: null });

  const { productionDate } = current.run;
  const orderDates = isAcross || layout.dates ? coveredDeliveries(productionDate) : [productionDate];
  const allowed = kind === "orders" ? orderDates : plannedDeliveries.map(({ deliveryDate }) => deliveryDate);
  const readings = dateColumn
    ? table.rows.map(({ cells }) => readDate(cells[dateColumn.index], words))
    : table.columns.map((column) => headingDate(column, words));
  const hasAllowedDay = (order: DateOrder) => readings.some((reading) => reading && dateAmong(reading, allowed, order));
  const knownOrder = dateOrderOf(readings);
  const isDoubtful = knownOrder === null && !hasAllowedDay("dayFirst") && hasAllowedDay("monthFirst");

  return (cells, { heading }) => {
    const cell = dateColumn ? cells[dateColumn.index] : heading;
    const reading = readDate(cell, words);
    if (!reading) return { failure: "unreadable-date", detail: cellText(cell) };
    let order = knownOrder ?? "dayFirst";
    if (isDoubtful && reading.kind === "date" && reading.dayFirst && reading.monthFirst) {
      const answer = ask({
        id: `dates/${table.id}`,
        type: "date-order",
        sheetName: table.sheetName,
        dayFirst: reading.dayFirst.monthAndDay,
        monthFirst: reading.monthFirst.monthAndDay,
      });
      if (answer === undefined) return null;
      if (answer === "monthFirst") order = answer;
    }
    const day = dateAmong(reading, allowed, order);
    return day ? { day } : { failure: kind === "orders" ? "other-bake" : "other-week", detail: cellText(cell) };
  };
}

export function withBakeDay(table: Table, layout: Layout, kind: DataKind, { words, current }: ImportContext): Layout {
  const { dates } = layout;
  if (kind !== "orders" || !dates) return layout;
  const readings = table.rows.flatMap(({ cells }) => readDate(cells[dates.index], words) ?? []);
  const isBakeDay = readings.length > 0 && readings.every((reading) => isOneOf(reading, [current.run.productionDate]));
  return isBakeDay ? { ...layout, dates: undefined, bakeDates: dates } : layout;
}

export function isOfAnotherDay(table: Table, { dates }: Layout, { words, current }: ImportContext): boolean {
  const previousDate = previousProductionDate(current.run.productionDate);
  const recent = [previousDate, ...coveredDeliveries(previousDate)];
  const inRows = dates
    ? fullDates(
        table.rows.map(({ cells }) => cells[dates.index]),
        words,
      )
    : [];
  return ![...datesAbove(table, words), ...inRows].every((date) => isOneOf(date, recent));
}

export function isUndated(table: Table, layout: Layout, { words, current }: ImportContext): boolean {
  if (layout.dates || layout.across === "date" || layout.bakeDates?.meaning === "bakeDate") return false;
  const deliveries = coveredDeliveries(current.run.productionDate);
  return !datesAbove(table, words).some((date) => isOneOf(date, deliveries));
}

function datesAbove({ sheetName, titles }: Table, words: SpreadsheetWords): DateReading[] {
  return fullDates([{ kind: "text", text: sheetName }, ...titles], words);
}

function fullDates(cells: readonly (Cell | undefined)[], words: SpreadsheetWords): DateReading[] {
  return cells.map((cell) => readDate(cell, words)).filter((reading) => reading?.kind === "date");
}

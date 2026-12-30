import { coveredDeliveries, type IsoDate } from "../calendar";
import { findById } from "../catalog";
import type { CurrentData, DataTarget } from "../data-change";
import type { PlannedDelivery } from "../planning";
import type { NameKind } from "./names";
import type { Layout, Meaning } from "./recognition";
import { textOf, type Cell, type SheetRow } from "./sheet";
import { storedValue, type Amount, type Failure, type LeftOutReason, type Unit } from "./stored-value";
import { distinctTexts, headingDate, isBlank, shareOfNames, type Column, type Table, type Vocabulary } from "./tables";
import {
  amountText,
  dateAmong,
  dateOrderOf,
  decimalMarkOf,
  readAmount,
  readDate,
  type DateReading,
  type MonthAndDay,
} from "./values";
import { cleanText, normalizeText, sizeInGrams, unitIn, withoutSize } from "./words";

export type SiteData = { current: CurrentData; plannedDeliveries: readonly PlannedDelivery[] };

export type ImportContext = Vocabulary & SiteData;

export type Answers = ReadonlyMap<string, string>;

export type LeftOut = { reason: LeftOutReason; sheetName: string; row: number; detail: string };

export type Question =
  | { id: string; type: "same-name"; kind: NameKind; text: string; itemId: string }
  | { id: string; type: "decimal-mark"; sheetName: string; title: string; example: string }
  | { id: string; type: "date-order"; sheetName: string; dayFirst: MonthAndDay; monthFirst: MonthAndDay };

export type Entry = {
  target: DataTarget;
  value: number;
  deliveryDate: IsoDate | null;
  row: number;
  rowText: string;
  otherName: string | null;
};

export type TableReading = {
  entries: Entry[];
  leftOut: LeftOut[];
  questions: Question[];
  score: Score;
};

export type Score = { points: number; knownNames: number; names: number; readValues: number; values: number };

const POINTS_PER_HALF = 50;

export function readTable(
  table: Table,
  layout: Layout,
  meaning: Meaning,
  context: ImportContext,
  answers: Answers,
): TableReading {
  const { words, names, current } = context;
  const { catalog, run } = current;
  const { sheetName } = table;
  const entries: Entry[] = [];
  const leftOut: LeftOut[] = [];
  const questions = new Map<string, Question>();
  let values = 0;
  let readValues = 0;

  const allowedDates =
    meaning.kind === "orders"
      ? layout.dates || layout.across === "date"
        ? coveredDeliveries(run.productionDate)
        : [run.productionDate]
      : context.plannedDeliveries.map(({ deliveryDate }) => deliveryDate);
  const dateColumn = layout.across === "date" ? undefined : (layout.dates ?? layout.bakeDates);
  const dateReadings = [
    ...table.rows.map(({ cells }) => (dateColumn ? readDate(cells[dateColumn.index], words) : null)),
    ...table.columns.map((column) => (layout.across === "date" ? headingDate(column, words) : null)),
  ];
  const dateOrder = dateOrderOf(dateReadings);
  const dateOrderId = `dates/${table.id}`;
  const answeredOrder = answers.get(dateOrderId);
  const usedOrder = dateOrder ?? (answeredOrder === "monthFirst" ? "monthFirst" : "dayFirst");
  const isMonthFirstLikely =
    dateOrder === null &&
    !dateReadings.some((reading) => reading && dateAmong(reading, allowedDates, "dayFirst")) &&
    dateReadings.some((reading) => reading && dateAmong(reading, allowedDates, "monthFirst"));
  const tableMark = decimalMarkOf(table.columns.flatMap((column) => digitsIn(table, column)));

  function readName(kind: NameKind, text: string): string | Failure | null {
    const detail = cleanText(text);
    if (detail === "") return { failure: "missing-name", detail: kind };
    const match = names[kind](detail);
    if (match.kind === "certain") return match.id;
    if (match.kind === "unknown") return { failure: "unknown-name", detail };
    const id = `name/${kind}/${normalizeText(detail)}`;
    questions.set(id, { id, type: "same-name", kind, text: detail, itemId: match.id });
    if (answers.get(id) === "yes") return match.id;
    return answers.get(id) === "no" ? { failure: "refused-name", detail } : null;
  }

  function nameIn(kind: NameKind, cells: SheetRow["cells"], column: Column) {
    const named = layout.names[kind];
    return readName(kind, named ? textOf(cells[named.index]) : column.title);
  }

  function readDay(cells: SheetRow["cells"], column: Column): { day: IsoDate | null } | Failure | null {
    if (layout.across !== "date" && !dateColumn) return { day: null };
    const cell = dateColumn ? cells[dateColumn.index] : column.heading;
    const reading: DateReading | null = readDate(cell, words);
    if (!reading) return { failure: "unreadable-date", detail: dateText(cell) };
    if (isMonthFirstLikely && reading.kind === "date" && reading.dayFirst && reading.monthFirst) {
      const [dayFirst, monthFirst] = [reading.dayFirst.monthAndDay, reading.monthFirst.monthAndDay];
      if (!questions.has(dateOrderId))
        questions.set(dateOrderId, { id: dateOrderId, type: "date-order", sheetName, dayFirst, monthFirst });
      if (answeredOrder === undefined) return null;
    }
    const day = dateAmong(reading, allowedDates, usedOrder);
    return day ? { day } : { failure: "other-day", detail: dateText(cell) };
  }

  function readValue(cells: SheetRow["cells"], column: Column): Amount | Failure | null {
    const cell = cells[column.index];
    const unitCell = layout.units ? textOf(cells[layout.units.index]) : "";
    if (cell?.kind === "number") {
      return cell.number < 0
        ? { failure: "out-of-range", detail: String(cell.number) }
        : { amount: cell.number, unit: unitFor("", column, unitCell) };
    }
    const typed = amountText(textOf(cell));
    if (!typed) {
      const isNegative = amountText(textOf(cell).replace(/^\s*[-–—−]/, "")) !== null;
      return { failure: isNegative ? "out-of-range" : "not-a-number", detail: dateText(cell) };
    }
    if (typed.isMoney && meaning.kind !== "pack-prices" && meaning.kind !== "sale-prices")
      return { failure: "unknown-unit", detail: textOf(cell) };
    const unit = unitFor(typed.unitText, column, unitCell);
    if (typed.unitText !== "" && unitIn(typed.unitText, words) === null)
      return { failure: "not-a-number", detail: textOf(cell) };
    const amount = readAmount(typed.digits, decimalMarkOf(digitsIn(table, column)) ?? tableMark);
    if (amount === null) return { failure: "not-a-number", detail: textOf(cell) };
    if (amount !== "unclear") return { amount, unit };
    const isCount =
      (meaning.kind === "orders" || meaning.kind === "plan") && (unit.name === null || unit.name === "count");
    if (isCount) return { amount: Number(typed.digits.replaceAll(/[.,]/g, "")), unit };
    const id = `mark/${table.id}/${column.index}`;
    questions.set(id, { id, type: "decimal-mark", sheetName, title: column.title, example: typed.digits });
    const answer = answers.get(id);
    const confirmed = answer === "," || answer === "." ? readAmount(typed.digits, answer) : null;
    return typeof confirmed === "number" ? { amount: confirmed, unit } : null;
  }

  function unitFor(ownText: string, column: Column, unitCell: string): Unit {
    const title = layout.across === "product" ? withoutSize(column.title) : column.title;
    const isAmountTitle = layout.across === null || layout.across === "product";
    const texts = [ownText, isAmountTitle ? title : "", unitCell];
    for (const text of texts) {
      const grams = sizeInGrams(text);
      if (grams !== null) return { name: "pack", grams };
      const name = unitIn(text, words);
      if (name) return { name, grams };
    }
    return { name: cleanText(unitCell) === "" ? meaning.unit : "unknown", grams: null };
  }

  for (const row of table.rows) {
    for (const column of meaning.amounts) {
      if (isBlank(row.cells[column.index])) continue;
      values += 1;
      const refuse = ({ failure, detail }: Failure) =>
        leftOut.push({ reason: failure, sheetName, row: row.number, detail });
      const value = readValue(row.cells, column);
      if (value === null || !("failure" in value)) readValues += 1;
      const target = readTarget(row.cells, column);
      for (const result of [target, value]) if (result && "failure" in result) refuse(result);
      if (!target || "failure" in target || !value || "failure" in value) continue;
      const stored = storedValue(target.target, value, target.nameText, catalog);
      if (typeof stored !== "number") refuse(stored);
      else {
        entries.push({
          target: target.target,
          value: stored,
          deliveryDate: target.deliveryDate,
          row: row.number,
          rowText: JSON.stringify(row.cells),
          otherName: target.otherName,
        });
      }
    }
  }

  type Target = { target: DataTarget; deliveryDate: IsoDate | null; nameText: string; otherName: string | null };

  function readTarget(cells: SheetRow["cells"], column: Column): Target | Failure | null {
    const itemKind = meaning.kind === "stock" || meaning.kind === "pack-prices" ? "ingredient" : "product";
    const named = layout.names[itemKind];
    const nameText = named ? textOf(cells[named.index]) : column.title;
    const itemId = nameIn(itemKind, cells, column);
    if (itemId === null || typeof itemId !== "string") return itemId;
    const items: readonly { id: string; name: string }[] =
      itemKind === "ingredient" ? catalog.ingredients : catalog.products;
    const otherName =
      normalizeText(nameText) === normalizeText(findById(items, itemId).name) ? null : cleanText(nameText);
    const about = (target: DataTarget, deliveryDate: IsoDate | null = null) => ({
      target,
      deliveryDate,
      nameText,
      otherName,
    });
    if (meaning.kind === "stock" || meaning.kind === "pack-prices")
      return about({ kind: meaning.kind, ingredientId: itemId });
    if (meaning.kind === "sale-prices") return about({ kind: meaning.kind, productId: itemId });
    const found = readDay(cells, column);
    if (!found || "failure" in found) return found;
    const deliveryDate = dateColumn && dateColumn === layout.bakeDates ? null : found.day;
    if (meaning.kind === "plan") {
      return deliveryDate === null ? null : about({ kind: "plan", deliveryDate, productId: itemId }, deliveryDate);
    }
    const customerId = layout.onlyCustomer ?? nameIn("customer", cells, column);
    if (customerId === null || typeof customerId !== "string") return customerId;
    return about({ kind: "orders", customerId, productId: itemId }, deliveryDate);
  }

  return { entries, leftOut, questions: [...questions.values()], score: scoreOf() };

  function scoreOf(): Score {
    const kinds: NameKind[] = [
      meaning.kind === "stock" || meaning.kind === "pack-prices" ? "ingredient" : "product",
      ...(meaning.kind === "orders" && !layout.onlyCustomer ? (["customer"] as const) : []),
    ];
    const texts = kinds.map((kind) => {
      const column = layout.names[kind];
      return { kind, texts: column ? distinctTexts(table, column) : meaning.amounts.map(({ title }) => title) };
    });
    const share = texts.reduce((sum, { kind, texts: own }) => sum + shareOfNames(own, kind, names), 0) / kinds.length;
    const all = texts.flatMap(({ kind, texts: own }) => own.map((text) => names[kind](text).kind === "certain"));
    return {
      points: Math.round(POINTS_PER_HALF * share + POINTS_PER_HALF * (values > 0 ? readValues / values : 0)),
      knownNames: all.filter(Boolean).length,
      names: all.length,
      readValues,
      values,
    };
  }
}

function digitsIn(table: Table, { index }: Column): string[] {
  return table.rows.flatMap(({ cells }) => amountText(textOf(cells[index]))?.digits ?? []);
}

function dateText(cell: Cell | undefined): string {
  if (cell?.kind === "date") return cell.date;
  return cell?.kind === "number" ? String(cell.number) : textOf(cell);
}

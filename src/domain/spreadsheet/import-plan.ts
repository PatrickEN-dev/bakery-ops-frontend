import { addDays, coveredDeliveries, previousProductionDate, type IsoDate } from "../calendar";
import type { Catalog } from "../catalog";
import { MAX_PRICE_CENTS } from "../costing";
import { currentValue, targetKey, type DataChange, type DataKind } from "../data-change";
import { MAX_UNITS } from "../production-run";
import { MAX_STOCK_GRAMS } from "../stock";
import {
  readTable,
  type Answers,
  type ImportContext,
  type LeftOut,
  type Question,
  type Score,
  type SiteData,
  type TableReading,
} from "./reading";
import { recognize, type ExportOnlyKind, type Layout, type Meaning, type MissingColumn } from "./recognition";
import { EXPORTED_VALUES_SHEET, textOf, type Sheet } from "./sheet";
import { mergeEntries, type FoundEntry } from "./merge-entries";
import type { LeftOutReason } from "./stored-value";
import { findTables, type Table } from "./tables";
import { createNameMatchers } from "./names";
import { isOneOf, readDate, type DateReading } from "./values";
import { createColumnReader, type SpreadsheetWords } from "./words";

const LEAST_POINTS = 75;
const UNUSUAL_RATIO = 3;
const BAKE_QUESTION: BakeQuestion = { id: "which-bake", type: "which-bake" };
const LEAST_COMPARED_VALUES = 3;

export type MeaningQuestion = {
  id: string;
  type: "meaning";
  sheetName: string;
  options: { id: string; kind: DataKind; unit: Meaning["unit"]; title: string }[];
  reason: "unclear-columns" | "few-matches" | "other-date";
  score: Score | null;
};

export type BakeQuestion = { id: string; type: "which-bake" };

export type OlderValuesQuestion = { id: string; type: "older-values"; count: number };

export type PriceQuestion = { id: string; type: "unusual-price"; change: PreviewChange };

export type ValuesQuestion = {
  id: string;
  type: "unusual-values";
  sheetName: string;
  change: DataChange & { from: number; to: number };
};

export type PreviewChange = DataChange & { to: number; shownFrom: number; row: number; otherName: string | null };

export function isNewValue({ shownFrom }: PreviewChange): boolean {
  return shownFrom === 0;
}

export type TableReport = { id: string; sheetName: string; firstRow: number } & (
  | { status: "recognised"; kind: DataKind; score: Score; unusedColumns: string[] }
  | { status: "unsure" }
  | { status: "export-only"; kind: ExportOnlyKind }
  | { status: "incomplete"; missing: MissingColumn }
  | { status: "unrelated" }
  | { status: "hidden" }
  | { status: "refused" }
);

export type ImportPlan = {
  tables: TableReport[];
  questions: (Question | MeaningQuestion | BakeQuestion | ValuesQuestion | PriceQuestion | OlderValuesQuestion)[];
  changes: PreviewChange[];
  unchangedCount: number;
  leftOut: LeftOut[];
  hiddenCount: number;
};

export type ImportSource = SiteData & { catalogs: readonly Catalog[]; words: SpreadsheetWords };

export function planImport(sheets: readonly Sheet[], source: ImportSource, answers: Answers): ImportPlan {
  const { catalogs, words, current, plannedDeliveries } = source;
  const names = createNameMatchers(catalogs, words);
  const context: ImportContext = { words, meaningOf: createColumnReader(words), names, current, plannedDeliveries };
  const reports: TableReport[] = [];
  const questions: ImportPlan["questions"] = [];
  const leftOut: LeftOut[] = [];
  const entries: FoundEntry[] = [];
  const exported = exportedBefore(sheets);
  const isBakeConfirmed = answers.get(BAKE_QUESTION.id) === "yes";
  let isUndated = false;

  for (const sheet of sheets) {
    if (sheet.name === EXPORTED_VALUES_SHEET) continue;
    if (sheet.isHidden) {
      reports.push({ id: sheet.name, sheetName: sheet.name, firstRow: 1, status: "hidden" });
      continue;
    }
    for (const table of findTables(sheet, context)) {
      const about = { id: table.id, sheetName: table.sheetName, firstRow: table.rows[0]?.number ?? 1 };
      const recognition = recognize(table, context);
      if (!("layout" in recognition)) {
        reports.push({ ...about, ...recognition });
        continue;
      }
      const { options } = recognition;
      const id = `meaning/${table.id}`;
      const answer = answers.get(id);
      const confirmed = options.find((option) => optionId(option) === answer);
      const meaning = confirmed ?? options[0];
      const layout = withBakeDay(table, recognition.layout, meaning, context);
      const reading = readTable(table, layout, meaning, context, answers);
      const reason = doubtAbout(recognition.status, table, layout, meaning, reading.score, context);
      if (reason) {
        questions.push({
          id,
          type: "meaning",
          sheetName: table.sheetName,
          reason,
          score: reading.score,
          options: options.map((option) => ({
            id: optionId(option),
            kind: option.kind,
            unit: option.unit,
            title: option.amounts.length === 1 ? (option.amounts[0]?.title ?? "") : "",
          })),
        });
      }
      if (reason && !confirmed) {
        reports.push({ ...about, status: answer === "none" ? "refused" : "unsure" });
        continue;
      }
      const used = [...Object.values(layout.names), layout.dates, layout.bakeDates, layout.units, ...meaning.amounts];
      reports.push({
        ...about,
        status: "recognised",
        kind: meaning.kind,
        score: reading.score,
        unusedColumns: table.columns.flatMap((column) => (used.includes(column) || !column.title ? [] : column.title)),
      });
      questions.push(...reading.questions);
      leftOut.push(...reading.leftOut);
      const change = unusualChange(reading, exported, context);
      const valuesId = `values/${table.id}`;
      if (change) questions.push({ id: valuesId, type: "unusual-values", sheetName: table.sheetName, change });
      const isConfirmed = answers.get(valuesId) === "yes";
      const needsBake = isUndatedOrder(table, layout, meaning, context);
      isUndated ||= needsBake;
      if ((change && !isConfirmed) || (needsBake && !isBakeConfirmed)) continue;
      entries.push(
        ...reading.entries.map((entry) => ({ ...entry, tableId: table.id, sheetName: table.sheetName, isConfirmed })),
      );
    }
  }

  const merged = mergeEntries(entries, coveredDeliveries(current.run.productionDate), leftOut);
  const [untouched, edited] = [true, false].map((isUntouched) =>
    merged.filter(({ target, value }) => (exported.get(targetKey(target)) === value) === isUntouched),
  );
  const older = compare(untouched ?? [], context, answers);
  const newer = compare(edited ?? [], context, answers);
  const restores = answers.get("older-values") === "yes";
  if (older.changes.length > 0)
    questions.push({ id: "older-values", type: "older-values", count: older.changes.length });
  const used = restores ? [newer, older] : [newer];
  const all = [
    ...(isUndated ? [BAKE_QUESTION] : []),
    ...questions,
    ...used.flatMap((comparison) => comparison.questions),
  ];
  return {
    tables: reports,
    questions: [...new Map(all.map((question) => [question.id, question])).values()],
    changes: used.flatMap((comparison) => comparison.changes),
    unchangedCount: newer.unchangedCount + older.unchangedCount + (restores ? 0 : older.changes.length),
    leftOut: [...leftOut, ...used.flatMap((comparison) => comparison.leftOut)],
    hiddenCount: sheets.reduce((total, sheet) => total + (sheet.isHidden ? 0 : sheet.hiddenCount), 0),
  };
}

function withBakeDay(table: Table, layout: Layout, { kind }: Meaning, { words, current }: ImportContext): Layout {
  const { dates } = layout;
  if (kind !== "orders" || !dates) return layout;
  const { productionDate } = current.run;
  const readings = table.rows.flatMap(({ cells }) => readDate(cells[dates.index], words) ?? []);
  const isBakeDay = readings.length > 0 && readings.every((reading) => isOneOf(reading, [productionDate]));
  return isBakeDay ? { ...layout, dates: undefined, bakeDates: dates } : layout;
}

function unusualChange(
  { entries, leftOut }: TableReading,
  exported: ReadonlyMap<string, number>,
  context: ImportContext,
): ValuesQuestion["change"] | null {
  const groups = Map.groupBy(entries, ({ target }) => targetKey(target));
  const compared = [...groups].flatMap(([key, group]) => {
    const [first] = group;
    const to = group.reduce((total, { value }) => total + value, 0);
    if (!first || exported.get(key) === to) return [];
    const { target } = first;
    const from = currentValue(context.current, target) ?? suggestedUnits(target, context);
    return from > 0 ? [{ target, from, to, ratio: ratioBetween(from, to) }] : [];
  });
  const unusual = compared.filter(({ ratio }) => ratio >= UNUSUAL_RATIO).toSorted((a, b) => b.ratio - a.ratio);
  const isMostlyUnusual = compared.length >= LEAST_COMPARED_VALUES && unusual.length * 2 > compared.length;
  const hasFraction = leftOut.some(({ reason }) => reason === "not-whole");
  const [worst] = unusual;
  return worst && (isMostlyUnusual || hasFraction) ? { target: worst.target, from: worst.from, to: worst.to } : null;
}

function ratioBetween(from: number, to: number): number {
  return Math.max(from, to) / Math.min(from, to);
}

function exportedBefore(sheets: readonly Sheet[]): Map<string, number> {
  const rows = sheets.find(({ name }) => name === EXPORTED_VALUES_SHEET)?.rows ?? [];
  return new Map(
    rows.flatMap(({ cells: [key, value] }) => (value?.kind === "number" ? [[textOf(key), value.number] as const] : [])),
  );
}

function optionId({ kind, unit, amounts }: Meaning): string {
  return [kind, unit, amounts.length === 1 && amounts[0]?.index]
    .filter((part) => part !== null && part !== false)
    .join("/");
}

function doubtAbout(
  status: "unsure" | "recognised",
  table: Table,
  layout: Layout,
  { kind }: Meaning,
  { points }: Score,
  { words, current }: ImportContext,
): MeaningQuestion["reason"] | null {
  if (status === "unsure") return "unclear-columns";
  if (kind === "stock") {
    const { productionDate } = current.run;
    const dates = layout.dates;
    const inRows = dates ? table.rows.flatMap(({ cells }) => dateReading(readDate(cells[dates.index], words))) : [];
    const recent = daysBetween(previousProductionDate(productionDate), productionDate);
    if (![...datesAbove(table, words), ...inRows].every((date) => isOneOf(date, recent))) return "other-date";
  }
  return points < LEAST_POINTS ? "few-matches" : null;
}

function isUndatedOrder(table: Table, layout: Layout, { kind }: Meaning, { words, current }: ImportContext): boolean {
  if (kind !== "orders" || layout.dates || layout.across === "date" || layout.bakeDates?.meaning === "bakeDate")
    return false;
  const deliveries = coveredDeliveries(current.run.productionDate);
  return !datesAbove(table, words).some((date) => isOneOf(date, deliveries));
}

function datesAbove({ sheetName, titles }: Table, words: SpreadsheetWords): DateReading[] {
  return [{ kind: "text" as const, text: sheetName }, ...titles].flatMap((cell) => dateReading(readDate(cell, words)));
}

function dateReading(reading: DateReading | null): DateReading[] {
  return reading?.kind === "date" ? [reading] : [];
}

function daysBetween(first: IsoDate, last: IsoDate): IsoDate[] {
  return first > last ? [] : [first, ...daysBetween(addDays(first, 1), last)];
}

function compare(
  entries: readonly FoundEntry[],
  context: ImportContext,
  answers: Answers,
): Omit<ImportPlan, "tables" | "hiddenCount"> {
  const questions: ImportPlan["questions"] = [];
  const leftOut: LeftOut[] = [];
  const changes: PreviewChange[] = [];
  let unchangedCount = 0;
  for (const { target, value, row, sheetName, otherName, isConfirmed } of entries) {
    const from = currentValue(context.current, target);
    if (from === undefined) continue;
    const shownFrom = from ?? suggestedUnits(target, context);
    const refuse = (reason: LeftOutReason) => leftOut.push({ reason, sheetName, row, detail: String(value) });
    if (value === shownFrom) {
      unchangedCount += 1;
      continue;
    }
    if (!isAccepted(target.kind, value)) {
      refuse("out-of-range");
      continue;
    }
    if (target.kind === "orders" && context.current.run.stage !== "open") {
      refuse("locked");
      continue;
    }
    const change: PreviewChange = { target, from, to: value, shownFrom, row, otherName };
    const isPrice = target.kind === "pack-prices" || target.kind === "sale-prices";
    if (isPrice && !isConfirmed && shownFrom > 0 && ratioBetween(shownFrom, value) >= UNUSUAL_RATIO) {
      const id = `price/${targetKey(target)}`;
      questions.push({ id, type: "unusual-price", change });
      if (answers.get(id) === "no") refuse("refused-price");
      if (answers.get(id) !== "yes") continue;
    }
    changes.push(change);
  }
  return { questions, changes, unchangedCount, leftOut };
}

function suggestedUnits(target: DataChange["target"], { plannedDeliveries }: ImportContext): number {
  if (target.kind !== "plan") return 0;
  const day = plannedDeliveries.find(({ deliveryDate }) => deliveryDate === target.deliveryDate);
  return day?.quantities.find(({ productId }) => productId === target.productId)?.suggestedUnits ?? 0;
}

function isAccepted(kind: DataKind, value: number): boolean {
  if (kind === "orders" || kind === "plan") return value >= 0 && value <= MAX_UNITS;
  if (kind === "stock") return value >= 0 && value <= MAX_STOCK_GRAMS;
  return value > 0 && value <= MAX_PRICE_CENTS;
}

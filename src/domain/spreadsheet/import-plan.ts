import { coveredDeliveries, type IsoDate } from "../calendar";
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
} from "./reading";
import { recognize, type ExportOnlyKind, type Layout, type Meaning, type MissingColumn } from "./recognition";
import { EXPORTED_VALUES_SHEET } from "./export-sheets";
import { textOf, type Sheet } from "./sheet";
import { mergeEntries, type FoundEntry } from "./merge-entries";
import type { LeftOutReason } from "./stored-value";
import { findTables, type Table } from "./tables";
import { createNameMatchers } from "./names";
import { readDate } from "./values";
import { createColumnReader, type SpreadsheetWords } from "./words";

const LEAST_POINTS = 75;
const UNUSUAL_PRICE_RATIO = 5;

export type MeaningQuestion = {
  id: string;
  type: "meaning";
  sheetName: string;
  options: { id: string; kind: DataKind; unit: Meaning["unit"]; title: string }[];
  reason: "unclear-columns" | "few-matches" | "other-date";
  score: Score | null;
};

export type OlderValuesQuestion = { id: string; type: "older-values"; count: number };

export type PriceQuestion = { id: string; type: "unusual-price"; change: PreviewChange };

export type PreviewChange = DataChange & { shownFrom: number; row: number; otherName: string | null };

export function isNewValue({ shownFrom }: PreviewChange): boolean {
  return shownFrom === 0;
}

export type TableReport = { id: string; sheetName: string; firstRow: number } & (
  | { status: "recognised"; kind: DataKind; score: Score; hasDate: boolean; unusedColumns: string[] }
  | { status: "unsure" }
  | { status: "export-only"; kind: ExportOnlyKind }
  | { status: "incomplete"; missing: MissingColumn }
  | { status: "unrelated" }
  | { status: "hidden" }
  | { status: "refused" }
);

export type ImportPlan = {
  tables: TableReport[];
  questions: (Question | MeaningQuestion | PriceQuestion | OlderValuesQuestion)[];
  changes: PreviewChange[];
  unchangedCount: number;
  leftOut: LeftOut[];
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
      const { layout, options } = recognition;
      const id = `meaning/${table.id}`;
      const answer = answers.get(id);
      const confirmed = options.find((option) => optionId(option) === answer);
      const meaning = confirmed ?? options[0];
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
        hasDate: hasDates(layout),
        unusedColumns: table.columns.flatMap((column) => (used.includes(column) || !column.title ? [] : column.title)),
      });
      questions.push(...reading.questions);
      leftOut.push(...reading.leftOut);
      entries.push(...reading.entries.map((entry) => ({ ...entry, tableId: table.id, sheetName: table.sheetName })));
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
  const all = [...questions, ...used.flatMap((comparison) => comparison.questions)];
  return {
    tables: reports,
    questions: [...new Map(all.map((question) => [question.id, question])).values()],
    changes: used.flatMap((comparison) => comparison.changes),
    unchangedCount: newer.unchangedCount + older.unchangedCount + (restores ? 0 : older.changes.length),
    leftOut: [...leftOut, ...used.flatMap((comparison) => comparison.leftOut)],
  };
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

function hasDates({ dates, bakeDates, across }: Layout): boolean {
  return dates !== undefined || bakeDates !== undefined || across === "date";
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
  if (kind === "orders" && !hasDates(layout)) {
    const { productionDate } = current.run;
    const own = [productionDate, ...coveredDeliveries(productionDate)];
    const dates = table.titles.flatMap((cell) => readDate(cell, words) ?? []);
    if (dates.length > 0 && !dates.some((date) => own.some((day) => isSameDay(date, day)))) return "other-date";
  }
  return points < LEAST_POINTS ? "few-matches" : null;
}

function isSameDay(reading: NonNullable<ReturnType<typeof readDate>>, day: IsoDate): boolean {
  if (reading.kind !== "date") return false;
  return [reading.dayFirst, reading.monthFirst].some(
    (partial) => partial !== null && day.endsWith(partial.monthAndDay) && day.startsWith(partial.year),
  );
}

function compare(entries: readonly FoundEntry[], context: ImportContext, answers: Answers): Omit<ImportPlan, "tables"> {
  const questions: ImportPlan["questions"] = [];
  const leftOut: LeftOut[] = [];
  const changes: PreviewChange[] = [];
  let unchangedCount = 0;
  for (const { target, value, row, sheetName, otherName } of entries) {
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
    const ratio = Math.max(value, shownFrom) / Math.min(value, shownFrom);
    if (isPrice && shownFrom > 0 && ratio >= UNUSUAL_PRICE_RATIO) {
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

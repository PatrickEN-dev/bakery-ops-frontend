import { coveredDeliveries } from "../calendar";
import { targetKey, type DataChange, type DataKind } from "../data-change";
import { doubtsAbout } from "./doubts";
import { createImportContext, type ImportContext, type ImportSource } from "./import-context";
import { mergeEntries, type FoundEntry } from "./merge-entries";
import type { Answers, DoubtReason, Question } from "./questions";
import { readTable, type LeftOut, type Score, type TableReading } from "./reading";
import { recognize, type ExportOnlyKind, type Layout, type Meaning, type MissingColumn } from "./recognition";
import { EXPORTED_VALUES_SHEET, type Sheet } from "./sheet";
import { compareWithSite, type Comparison } from "./site-comparison";
import { isOfAnotherDay, isUndated, withBakeDay } from "./table-dates";
import { findTables, type Table } from "./tables";

export type PreviewChange = DataChange & { to: number; shownFrom: number; otherName: string | null };

export type TableReport = { sheetName: string } & (
  | { status: "recognized"; kind: DataKind; score: Score; unusedColumns: string[] }
  | { status: "export-only"; kind: ExportOnlyKind }
  | { status: "incomplete"; missing: MissingColumn }
  | { status: "unsure" | "unrelated" | "hidden" | "refused" }
);

export type ImportPlan = {
  tables: TableReport[];
  questions: Question[];
  changes: PreviewChange[];
  unchangedCount: number;
  leftOut: LeftOut[];
  hiddenCount: number;
};

type TableFindings = { report: TableReport; questions: Question[]; leftOut: LeftOut[]; entries: FoundEntry[] };

const LEAST_POINTS = 75;
const WHICH_BAKE: Question = { id: "which-bake", type: "which-bake" };

export function isNewValue({ shownFrom }: PreviewChange): boolean {
  return shownFrom === 0;
}

export function planImport(sheets: readonly Sheet[], source: ImportSource, answers: Answers): ImportPlan {
  const context = createImportContext(source);
  const tables = sheets
    .filter(({ name }) => name !== EXPORTED_VALUES_SHEET)
    .flatMap((sheet) =>
      sheet.isHidden
        ? withoutEntries({ sheetName: sheet.name, status: "hidden" })
        : findTables(sheet, context).map((table) => examine(table, context, answers)),
    );
  const { merged, leftOut: notMerged } = mergeEntries(
    tables.flatMap(({ entries }) => entries),
    coveredDeliveries(context.current.run.productionDate),
  );
  const { compared, leftOut: notAccepted } = compareWithSite(merged, sheets, context);
  const different = compared.filter(({ value, shownFrom }) => value !== shownFrom);
  const doubts = doubtsAbout(compared);
  const { changes, leftOut: notConfirmed } = confirm(different, doubts, answers);
  const found = [...tables.flatMap(({ questions }) => questions), ...doubts.values()];
  return {
    tables: tables.map(({ report }) => report),
    questions: withoutRepeats([...found.filter(({ type }) => type === "which-bake"), ...found]),
    changes,
    unchangedCount: compared.length - different.length,
    leftOut: [...tables.flatMap(({ leftOut }) => leftOut), ...notMerged, ...notAccepted, ...notConfirmed],
    hiddenCount: sheets.reduce((total, sheet) => total + (sheet.isHidden ? 0 : sheet.hiddenCount), 0),
  };
}

function examine(table: Table, context: ImportContext, answers: Answers): TableFindings {
  const { id: tableId, sheetName } = table;
  const recognition = recognize(table, context);
  if (!("layout" in recognition)) return withoutEntries({ sheetName, ...recognition });

  const { options, status } = recognition;
  const meaningId = `meaning/${tableId}`;
  const answer = answers.get(meaningId);
  const confirmed = options.find((option) => optionId(option) === answer);
  const meaning = confirmed ?? options[0];
  const layout = withBakeDay(table, recognition.layout, meaning.kind, context);
  const reading = readTable(table, layout, meaning, context, answers);
  const reason = status === "unsure" ? "unclear-columns" : doubtAbout(table, layout, meaning, reading, context);
  const questions: Question[] = reason
    ? [{ id: meaningId, type: "meaning", sheetName, reason, options: options.map(describeOption) }]
    : [];
  if (reason && !confirmed)
    return { ...withoutEntries({ sheetName, status: answer === "none" ? "refused" : "unsure" }), questions };

  const needsBake = meaning.kind === "orders" && isUndated(table, layout, context);
  if (needsBake) questions.push(WHICH_BAKE);
  if (needsBake && answers.get(WHICH_BAKE.id) === "no")
    return { ...withoutEntries({ sheetName, status: "refused" }), questions };

  const tableHasFractions = reading.leftOut.some(({ reason: failure }) => failure === "not-whole");
  const isWaiting = needsBake && answers.get(WHICH_BAKE.id) !== "yes";
  return {
    report: {
      sheetName,
      status: "recognized",
      kind: meaning.kind,
      score: reading.score,
      unusedColumns: unusedColumns(table, layout, meaning),
    },
    questions: [...questions, ...reading.questions],
    leftOut: reading.leftOut,
    entries: isWaiting ? [] : reading.entries.map((entry) => ({ ...entry, tableId, sheetName, tableHasFractions })),
  };
}

function confirm(
  different: readonly Comparison[],
  doubts: ReadonlyMap<string, Question>,
  answers: Answers,
): Pick<ImportPlan, "changes" | "leftOut"> {
  const changes: PreviewChange[] = [];
  const leftOut: LeftOut[] = [];
  for (const { target, value, from, shownFrom, otherName, sheetName, row } of different) {
    const doubt = doubts.get(targetKey(target));
    const answer = doubt ? answers.get(doubt.id) : "yes";
    const reason = doubt?.type === "older-values" ? "kept-value" : "refused-value";
    if (answer === "yes") changes.push({ target, from, to: value, shownFrom, otherName });
    if (answer === "no") leftOut.push({ reason, sheetName, row, target, value });
  }
  return { changes, leftOut };
}

function withoutEntries(report: TableReport): TableFindings {
  return { report, questions: [], leftOut: [], entries: [] };
}

function withoutRepeats(questions: readonly Question[]): Question[] {
  return [...new Map(questions.map((question) => [question.id, question])).values()];
}

function unusedColumns(table: Table, layout: Layout, { amounts }: Meaning): string[] {
  const used = [...Object.values(layout.names), layout.dates, layout.bakeDates, layout.units, ...amounts];
  return table.columns.flatMap((column) => (used.includes(column) || !column.title ? [] : column.title));
}

function doubtAbout(
  table: Table,
  layout: Layout,
  { kind }: Meaning,
  { score }: TableReading,
  context: ImportContext,
): DoubtReason | null {
  if (kind === "stock" && isOfAnotherDay(table, layout, context)) return "other-date";
  return score.points < LEAST_POINTS ? "few-matches" : null;
}

function optionId({ kind, unit, amounts: [first, ...others] }: Meaning): string {
  return [kind, unit, others.length === 0 ? first?.index : null].filter((part) => part !== null).join("/");
}

function describeOption(meaning: Meaning) {
  const { kind, unit, amounts } = meaning;
  return { id: optionId(meaning), kind, unit, title: amounts.length === 1 ? (amounts[0]?.title ?? "") : "" };
}

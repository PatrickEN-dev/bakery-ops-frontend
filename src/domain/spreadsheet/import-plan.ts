import { coveredDeliveries } from "../calendar";
import { targetKey, type DataChange, type DataKind } from "../data-change";
import { doubtsAbout } from "./doubts";
import { createImportContext, type ImportSource, type ReadingContext } from "./import-context";
import { mergeEntries, type FoundEntry } from "./merge-entries";
import { DATED_KINDS, otherSubjects, type DatedKind } from "./objections";
import type { Answers, DoubtReason, Question } from "./questions";
import { readTable, type LeftOut, type Score, type TableReading } from "./reading";
import {
  recognize,
  type ExportOnlyKind,
  type Layout,
  type Meaning,
  type MissingColumn,
  type Recognition,
} from "./recognition";
import { columnLetters, EXPORTED_VALUES_SHEET, type Sheet } from "./sheet";
import { compareWithSite, type Comparison } from "./site-comparison";
import { statesItsDays, withBakeDay } from "./table-dates";
import { findTables, type Column, type Table } from "./tables";
import { isBlank } from "./values";

type UnusedColumn = { title: string; letters: string };

export type PreviewChange = DataChange & { to: number; shownFrom: number; otherName: string | null };

export type TableReport = { sheetName: string } & (
  | { status: "recognized"; kind: DataKind; score: Score; unusedColumns: UnusedColumn[] }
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

export function isNewValue({ shownFrom }: PreviewChange): boolean {
  return shownFrom === 0;
}

export function planImport(sheets: readonly Sheet[], source: ImportSource, answers: Answers): ImportPlan {
  const context = createImportContext(source);
  const { productionDate } = context.current.run;
  const recognized = sheets
    .filter(({ name }) => name !== EXPORTED_VALUES_SHEET)
    .map((sheet) => ({
      sheet,
      found: sheet.isHidden
        ? []
        : findTables(sheet, context).map((table) => ({ table, recognition: recognize(table, context) })),
    }));
  const states = (kind: DatedKind) =>
    recognized.some(({ found }) =>
      found.some(({ table, recognition }) => {
        const mayBeOfKind = "options" in recognition && recognition.options.some((option) => option.kind === kind);
        return mayBeOfKind && statesItsDays(table, recognition.layout, kind, context);
      }),
    );
  const statedKinds = new Set(DATED_KINDS.filter(states));
  const tables = recognized.flatMap(({ sheet, found }) =>
    sheet.isHidden
      ? withoutEntries({ sheetName: sheet.name, status: "hidden" })
      : found.map(({ table, recognition }) => examine(table, recognition, { ...context, statedKinds }, answers)),
  );
  const { merged, leftOut: notMerged } = mergeEntries(
    tables.flatMap(({ entries }) => entries),
    coveredDeliveries(productionDate),
  );
  const { compared, leftOut: notAccepted } = compareWithSite(merged, sheets, context);
  const different = compared.filter(({ value, shownFrom }) => value !== shownFrom);
  const doubts = doubtsAbout(compared);
  const { changes, leftOut: notConfirmed } = confirm(different, doubts, answers);
  const found = [...tables.flatMap(({ questions }) => questions), ...doubts.values()];
  return {
    tables: tables.map(({ report }) => report),
    questions: withoutRepeats([
      ...found.filter(({ type }) => type === "which-bake" || type === "stated-day"),
      ...found,
    ]),
    changes,
    unchangedCount: compared.length - different.length,
    leftOut: [...tables.flatMap(({ leftOut }) => leftOut), ...notMerged, ...notAccepted, ...notConfirmed],
    hiddenCount: sheets.reduce((total, sheet) => total + (sheet.isHidden ? 0 : sheet.hiddenCount), 0),
  };
}

function examine(table: Table, recognition: Recognition, context: ReadingContext, answers: Answers): TableFindings {
  const { id: tableId, sheetName } = table;
  if (!("layout" in recognition)) return withoutEntries({ sheetName, ...recognition });

  const { options, status } = recognition;
  const meaningId = `meaning/${tableId}`;
  const answer = answers.get(meaningId);
  const confirmed = options.find((option) => optionId(option) === answer);
  const meaning = confirmed ?? options[0];
  const layout = withBakeDay(table, recognition.layout, meaning.kind, context);
  const reading = readTable(table, layout, meaning, context, answers);
  const quoted = [...new Set(otherSubjects(table, layout, meaning, context))];
  const reason = doubtAbout(status, quoted, reading);
  const questions: Question[] = reason
    ? [{ id: meaningId, type: "meaning", sheetName, reason, quoted, options: options.map(describeOption) }]
    : [];
  if (reason && !confirmed)
    return { ...withoutEntries({ sheetName, status: answer === "none" ? "refused" : "unsure" }), questions };

  const untitledId = `untitled/${tableId}`;
  const letters = untitledNumbers(table, meaning).map(({ index }) => columnLetters(index));
  if (letters.length > 0) questions.push({ id: untitledId, type: "untitled-columns", sheetName, letters });
  const canGoWithout = letters.length === 0 ? "yes" : answers.get(untitledId);
  if (canGoWithout === "no") return { ...withoutEntries({ sheetName, status: "refused" }), questions };

  const tableHasFractions = reading.leftOut.some(({ reason: failure }) => failure === "not-whole");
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
    entries: canGoWithout ? reading.entries.map((entry) => ({ ...entry, tableId, sheetName, tableHasFractions })) : [],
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

function unusedColumns({ columns, rows }: Table, layout: Layout, { amounts }: Meaning): UnusedColumn[] {
  const used = [...Object.values(layout.names), layout.dates, layout.bakeDates, layout.units, ...amounts];
  return columns
    .filter((column) => !used.includes(column) && rows.some(({ cells }) => !isBlank(cells[column.index])))
    .map(({ title, index }) => ({ title, letters: columnLetters(index) }));
}

function untitledNumbers({ columns }: Table, { amounts }: Meaning): Column[] {
  return columns.filter((column, at) => {
    const titledBefore = columns.slice(0, at).findLast(({ title }) => title !== "");
    const isExtra = column.title === "" && column.amounts > 0 && !amounts.includes(column);
    return isExtra && titledBefore !== undefined && amounts.includes(titledBefore);
  });
}

function doubtAbout(
  status: Recognition["status"],
  quoted: readonly string[],
  { score }: TableReading,
): DoubtReason | null {
  if (quoted.length > 0) return "other-subject";
  if (status === "unsure") return "unclear-columns";
  return score.points < LEAST_POINTS ? "few-matches" : null;
}

function optionId({ kind, unit, amounts: [first, ...others] }: Meaning): string {
  return [kind, unit, others.length === 0 ? first?.index : null].filter((part) => part !== null).join("/");
}

function describeOption(meaning: Meaning) {
  const { kind, unit, amounts } = meaning;
  const [column, ...others] = amounts;
  const isOneColumn = column !== undefined && others.length === 0;
  return {
    id: optionId(meaning),
    kind,
    unit,
    title: isOneColumn ? column.title : "",
    letters: isOneColumn ? columnLetters(column.index) : "",
  };
}

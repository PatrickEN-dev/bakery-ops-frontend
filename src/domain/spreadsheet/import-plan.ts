import { coveredDeliveries } from "../calendar";
import { currentValue, isAcceptedValue, isPriceKind, targetKey, type DataChange, type DataKind } from "../data-change";
import { createImportContext, type ImportContext, type ImportSource } from "./import-context";
import { mergeEntries, type FoundEntry } from "./merge-entries";
import type { Answers, ComparedValue, DoubtReason, Question } from "./questions";
import { readTable, type LeftOut, type Score, type TableReading } from "./reading";
import { recognize, type ExportOnlyKind, type Layout, type Meaning, type MissingColumn } from "./recognition";
import { EXPORTED_VALUES_SHEET, textOf, type Sheet } from "./sheet";
import { isOfAnotherDay, isUndated, withBakeDay } from "./table-dates";
import { findTables, type Table } from "./tables";

export type PreviewChange = DataChange & { to: number; shownFrom: number; otherName: string | null };

export type TableReport = { sheetName: string } & (
  | { status: "recognised"; kind: DataKind; score: Score; unusedColumns: string[] }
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

type ExportedValues = ReadonlyMap<string, number>;

type TableFindings = { report: TableReport; questions: Question[]; leftOut: LeftOut[]; entries: FoundEntry[] };

const LEAST_POINTS = 75;
const UNUSUAL_RATIO = 3;
const LEAST_COMPARED_VALUES = 3;
const WHICH_BAKE: Question = { id: "which-bake", type: "which-bake" };
const OLDER_VALUES = "older-values";

export function isNewValue({ shownFrom }: PreviewChange): boolean {
  return shownFrom === 0;
}

export function planImport(sheets: readonly Sheet[], source: ImportSource, answers: Answers): ImportPlan {
  const context = createImportContext(source);
  const exported = exportedBefore(sheets);
  const tables = sheets
    .filter(({ name }) => name !== EXPORTED_VALUES_SHEET)
    .flatMap((sheet) =>
      sheet.isHidden
        ? withoutEntries({ sheetName: sheet.name, status: "hidden" })
        : findTables(sheet, context).map((table) => examine(table, exported, context, answers)),
    );
  const { merged, leftOut: notMerged } = mergeEntries(
    tables.flatMap(({ entries }) => entries),
    coveredDeliveries(context.current.run.productionDate),
  );
  const isUntouched = ({ target, value }: FoundEntry) => exported.get(targetKey(target)) === value;
  const edited = compare(
    merged.filter((entry) => !isUntouched(entry)),
    context,
    answers,
  );
  const older = compare(merged.filter(isUntouched), context, answers);
  const olderCount = older.changes.length;
  const isRestoring = answers.get(OLDER_VALUES) === "yes";
  const used = isRestoring ? [edited, older] : [edited];
  const found = [
    ...tables.flatMap((table) => table.questions),
    ...(olderCount > 0 ? [{ id: OLDER_VALUES, type: OLDER_VALUES, count: olderCount } as const] : []),
    ...used.flatMap((comparison) => comparison.questions),
  ];
  return {
    tables: tables.map(({ report }) => report),
    questions: withoutRepeats([...found.filter(({ type }) => type === "which-bake"), ...found]),
    changes: used.flatMap(({ changes }) => changes),
    unchangedCount: edited.unchangedCount + older.unchangedCount,
    leftOut: [...tables.flatMap(({ leftOut }) => leftOut), ...notMerged, ...used.flatMap(({ leftOut }) => leftOut)],
    hiddenCount: sheets.reduce((total, sheet) => total + (sheet.isHidden ? 0 : sheet.hiddenCount), 0),
  };
}

function examine(table: Table, exported: ExportedValues, context: ImportContext, answers: Answers): TableFindings {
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

  questions.push(...reading.questions);
  const valuesId = `values/${tableId}`;
  const compared = unusualValue(reading, exported, context);
  const isConfirmed = answers.get(valuesId) === "yes";
  if (compared) questions.push({ id: valuesId, type: "unusual-values", sheetName, compared });
  const needsBake = meaning.kind === "orders" && isUndated(table, layout, context);
  if (needsBake) questions.push(WHICH_BAKE);
  const isBlocked = (compared && !isConfirmed) || (needsBake && answers.get(WHICH_BAKE.id) !== "yes");
  return {
    report: {
      sheetName,
      status: "recognised",
      kind: meaning.kind,
      score: reading.score,
      unusedColumns: unusedColumns(table, layout, meaning),
    },
    questions,
    leftOut: reading.leftOut,
    entries: isBlocked ? [] : reading.entries.map((entry) => ({ ...entry, tableId, sheetName, isConfirmed })),
  };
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

function unusualValue(
  { entries, leftOut }: TableReading,
  exported: ExportedValues,
  context: ImportContext,
): ComparedValue | null {
  const compared = [...Map.groupBy(entries, ({ target }) => targetKey(target))].flatMap(([key, group]) => {
    const [first] = group;
    const after = group.reduce((total, { value }) => total + value, 0);
    if (!first || exported.get(key) === after) return [];
    const before = currentValue(context.current, first.target) ?? suggestedUnits(first.target, context);
    return before > 0 ? [{ target: first.target, before, after }] : [];
  });
  const unusual = compared.filter(isUnusual).toSorted((a, b) => ratioOf(b) - ratioOf(a));
  const isMostlyUnusual = compared.length >= LEAST_COMPARED_VALUES && unusual.length * 2 > compared.length;
  const hasFraction = leftOut.some(({ reason }) => reason === "not-whole");
  return isMostlyUnusual || hasFraction ? (unusual[0] ?? null) : null;
}

function ratioOf({ before, after }: ComparedValue): number {
  return Math.max(before, after) / Math.min(before, after);
}

function isUnusual(compared: ComparedValue): boolean {
  return ratioOf(compared) >= UNUSUAL_RATIO;
}

function exportedBefore(sheets: readonly Sheet[]): ExportedValues {
  const rows = sheets.find(({ name }) => name === EXPORTED_VALUES_SHEET)?.rows ?? [];
  return new Map(
    rows.flatMap(({ cells: [key, value] }) => (value?.kind === "number" ? [[textOf(key), value.number] as const] : [])),
  );
}

function compare(
  entries: readonly FoundEntry[],
  context: ImportContext,
  answers: Answers,
): Pick<ImportPlan, "questions" | "changes" | "unchangedCount" | "leftOut"> {
  const questions: Question[] = [];
  const leftOut: LeftOut[] = [];
  const changes: PreviewChange[] = [];
  let unchangedCount = 0;
  for (const { target, value, row, sheetName, otherName, isConfirmed } of entries) {
    const from = currentValue(context.current, target);
    if (from === undefined) continue;
    const shownFrom = from ?? suggestedUnits(target, context);
    const refuse = (reason: LeftOut["reason"]) => leftOut.push({ reason, sheetName, row, detail: String(value) });
    const compared = { target, before: shownFrom, after: value };
    const needsAnswer = isPriceKind(target.kind) && !isConfirmed && shownFrom > 0 && isUnusual(compared);
    if (value === shownFrom) unchangedCount += 1;
    else if (!isAcceptedValue(target.kind, value)) refuse("out-of-range");
    else if (target.kind === "orders" && context.current.run.stage !== "open") refuse("locked");
    else {
      const id = `price/${targetKey(target)}`;
      if (needsAnswer) questions.push({ id, type: "unusual-price", compared });
      if (needsAnswer && answers.get(id) === "no") refuse("refused-price");
      if (!needsAnswer || answers.get(id) === "yes") changes.push({ target, from, to: value, shownFrom, otherName });
    }
  }
  return { questions, changes, unchangedCount, leftOut };
}

function suggestedUnits(target: DataChange["target"], { plannedDeliveries }: ImportContext): number {
  if (target.kind !== "plan") return 0;
  const day = plannedDeliveries.find(({ deliveryDate }) => deliveryDate === target.deliveryDate);
  return day?.quantities.find(({ productId }) => productId === target.productId)?.suggestedUnits ?? 0;
}

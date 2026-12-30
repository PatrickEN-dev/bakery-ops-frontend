import { NAME_KINDS, type NameKind, type Vocabulary } from "./names";
import { textOf, type Cell, type SheetRow } from "./sheet";
import { customerIn, labelIn, statesDate } from "./statements";
import { hasAmount, isBlank, readDate } from "./values";
import type { ColumnMeaning } from "./words";

type Header = { row: SheetRow; at: number };

export const HEADING_KINDS = ["product", "customer", "date"] as const;

export type HeadingKind = (typeof HEADING_KINDS)[number];

const LEAST_HEADER_CELLS = 2;
const LEAST_HEADER_SHARE = 0.5;

export function headersIn(rows: readonly SheetRow[], vocabulary: Vocabulary): Header[] {
  const found: Header[] = [];
  for (const [at, row] of rows.entries()) {
    const open = found.at(-1)?.row;
    if (isHeader(row, vocabulary) && !(open && continues(row, open, vocabulary))) found.push({ row, at });
  }
  const headers = found.filter((header, index) => {
    const next = found[index + 1];
    return !next || rows.slice(header.at + 1, next.at).some((row) => isData(row, header.row, vocabulary));
  });
  const [first] = rows;
  return headers.length > 0 || !first ? headers : [{ row: { number: first.number, cells: [] }, at: -1 }];
}

export function firstTitleRow(
  rows: readonly SheetRow[],
  { row: header, at }: Header,
  nextAt: number,
  vocabulary: Vocabulary,
): number {
  const between = rows.slice(at + 1, nextAt);
  const start = between.findLastIndex((row) => isData(row, header, vocabulary)) + 1;
  const isApart = ({ number }: SheetRow, index: number) => number > (rows[at + index]?.number ?? 0) + 1;
  const gapAt = between.findIndex((row, index) => index >= start && isApart(row, index));
  const below = between.slice(start, gapAt === -1 ? start : gapAt);
  const isBelow = below.every(({ cells }) => customerIn(filledCells(cells), vocabulary) === null);
  return at + 1 + start + (isBelow ? below.length : 0);
}

export function isData({ cells }: SheetRow, header: SheetRow, vocabulary: Vocabulary): boolean {
  const { names, words, meaningOf } = vocabulary;
  const filled = filledCells(cells);
  const label = labelIn(textOf(filled[0]), vocabulary);
  if (label === "customer") return false;
  const isKnown = (kind: NameKind) => (cell: Cell | undefined) => names[kind](textOf(cell)).kind === "certain";
  if (filled.some(isKnown("product")) || filled.some(isKnown("ingredient"))) return true;
  const isInItsColumn = cells.some(
    (cell, index) => isKnown("customer")(cell) && meaningOf(textOf(header.cells[index])).meaning === "customer",
  );
  if (isInItsColumn) return true;
  const statesDay = filled.some((cell, index) => {
    const { meaning } = meaningOf(textOf(cell).split(":")[0] ?? "");
    const isLabel = isDeliveryTitle(meaning) || meaning === "bakeDate";
    return isLabel && [cell, filled[index + 1]].some((one) => statesDate(one, words));
  });
  return filled.some(hasAmount) && !statesDay;
}

export function filledCells(cells: readonly (Cell | undefined)[]): Cell[] {
  return cells.flatMap((cell) => (cell === undefined || isBlank(cell) ? [] : cell));
}

function isHeader({ cells }: SheetRow, vocabulary: Vocabulary): boolean {
  const filled = cells.filter((cell) => !isBlank(cell));
  if (filled.some((cell) => hasAmount(cell) || textOf(cell).trimEnd().endsWith(":"))) return false;
  if (isLabelAndValue(filled, vocabulary)) return false;
  const meaningful = headingCells(cells, vocabulary);
  return meaningful >= LEAST_HEADER_CELLS && meaningful / filled.length >= LEAST_HEADER_SHARE;
}

function continues({ cells }: SheetRow, header: SheetRow, { words, meaningOf, names }: Vocabulary): boolean {
  const meanings = cells.map((cell) => meaningOf(textOf(cell)).meaning);
  if (NAME_KINDS.some((kind) => meanings.includes(kind))) return false;
  return cells.some((cell, index) => {
    const title = header.cells[index];
    const { meaning } = meaningOf(textOf(title));
    if (readDate(cell, words)?.kind === "date") return meaning !== null;
    return NAME_KINDS.some(
      (kind) => (meaning === kind || isBlank(title)) && names[kind](textOf(cell)).kind === "certain",
    );
  });
}

function isLabelAndValue(
  [label, value, ...others]: readonly (Cell | undefined)[],
  { words, meaningOf, names }: Vocabulary,
): boolean {
  if (others.length > 0) return false;
  const { meaning } = meaningOf(textOf(label));
  if (meaning === "customer") return names.customer(textOf(value)).kind !== "unknown";
  return (isDeliveryTitle(meaning) || meaning === "bakeDate") && readDate(value, words) !== null;
}

function headingCells(cells: readonly (Cell | undefined)[], { words, meaningOf, names }: Vocabulary): number {
  const members = { customer: 0, product: 0, date: 0 };
  const similar = { customer: 0, product: 0, date: 0 };
  let named = 0;
  for (const cell of cells) {
    const text = textOf(cell);
    const { meaning } = meaningOf(text);
    if (names.customer(text).kind === "certain") members.customer += 1;
    else if (names.product(text).kind === "certain") members.product += 1;
    else if (meaning) named += 1;
    else if (readDate(cell, words)) members.date += 1;
    else if (names.customer(text).kind === "similar") similar.customer += 1;
    else if (names.product(text).kind === "similar") similar.product += 1;
  }
  const counts = HEADING_KINDS.map((kind) => (members[kind] > 0 ? members[kind] + similar[kind] : 0));
  return named + Math.max(...counts);
}

export function isDeliveryTitle(meaning: ColumnMeaning | null): boolean {
  return meaning === "deliveryDate" || meaning === "anyDate";
}

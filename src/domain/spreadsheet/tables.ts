import type { NameKind, NameMatchers } from "./names";
import { textOf, type Cell, type Sheet, type SheetRow } from "./sheet";
import { amountText, readDate, type DateReading } from "./values";
import {
  cleanText,
  isTotal,
  normalizeText,
  type ColumnMeaning,
  type ColumnReader,
  type SpreadsheetWords,
} from "./words";

export type Vocabulary = { words: SpreadsheetWords; meaningOf: ColumnReader; names: NameMatchers };

export type Column = {
  index: number;
  title: string;
  meaning: ColumnMeaning | null;
  isClear: boolean;
  heading: Cell | undefined;
  amounts: number;
};

export type Table = {
  id: string;
  sheetName: string;
  titles: Cell[];
  columns: Column[];
  rows: SheetRow[];
};

type Header = { row: SheetRow; at: number };

export const HEADING_KINDS = ["product", "customer", "date"] as const;

export type HeadingKind = (typeof HEADING_KINDS)[number];

const LEAST_HEADER_CELLS = 2;
const LEAST_HEADER_SHARE = 0.5;
const MOST_TITLE_CELLS = 2;

export function isBlank(cell: Cell | undefined): boolean {
  return cell === undefined || (cell.kind === "text" && /^[-–—]?$/.test(cleanText(cell.text)));
}

export function findTables(sheet: Sheet, vocabulary: Vocabulary): Table[] {
  const rows = sheet.rows.filter(({ cells }) => cells.some((cell) => !isBlank(cell)));
  const headers = rows.flatMap((row, at): Header[] => (isHeader(row, vocabulary) ? [{ row, at }] : []));
  if (headers.length === 0) return withoutHeader(sheet.name, rows, vocabulary);
  const titleStarts = headers.map(({ at }, index) => firstTitleRow(rows, at, headers[index - 1]?.at));
  return headers.flatMap((header, index) => {
    const body = rows.slice(header.at + 1, titleStarts[index + 1]);
    const titles = rows.slice(titleStarts[index], header.at).flatMap(({ cells }) => filledCells(cells));
    return columnGroups(header.row, body).map((columns) =>
      createTable(sheet.name, header.row, titles, columns, body, vocabulary),
    );
  });
}

function firstTitleRow(rows: readonly SheetRow[], headerAt: number, previousHeaderAt: number | undefined): number {
  const isTitle = ({ cells }: SheetRow) => {
    const filled = filledCells(cells);
    return filled.length <= MOST_TITLE_CELLS && (previousHeaderAt === undefined || !filled.some(hasAmount));
  };
  const start = previousHeaderAt === undefined ? 0 : previousHeaderAt + 1;
  const lastOtherRow = rows.slice(start, headerAt).findLastIndex((row) => !isTitle(row));
  return start + lastOtherRow + 1;
}

function filledCells(cells: readonly (Cell | undefined)[]): Cell[] {
  return cells.flatMap((cell) => (cell === undefined || isBlank(cell) ? [] : cell));
}

function withoutHeader(sheetName: string, rows: SheetRow[], vocabulary: Vocabulary): Table[] {
  const [first] = rows;
  if (!first) return [];
  const width = Math.max(...rows.map(({ cells }) => cells.length));
  const header: SheetRow = { number: first.number, cells: [] };
  return [
    createTable(
      sheetName,
      header,
      [],
      Array.from({ length: width }, (_, index) => index),
      rows,
      vocabulary,
    ),
  ];
}

function isHeader({ cells }: SheetRow, vocabulary: Vocabulary): boolean {
  const filled = cells.filter((cell) => !isBlank(cell));
  if (filled.some((cell) => hasAmount(cell) || textOf(cell).trimEnd().endsWith(":"))) return false;
  if (isLabelAndValue(filled, vocabulary)) return false;
  const meaningful = headingCells(cells, vocabulary);
  return meaningful >= LEAST_HEADER_CELLS && meaningful / filled.length >= LEAST_HEADER_SHARE;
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
    else if (meaning) named += meaning === "unit" ? 0 : 1;
    else if (readDate(cell, words)) members.date += 1;
    else if (names.customer(text).kind === "similar") similar.customer += 1;
    else if (names.product(text).kind === "similar") similar.product += 1;
  }
  const counts = HEADING_KINDS.map((kind) => (members[kind] > 0 ? members[kind] + similar[kind] : 0));
  return named + Math.max(...counts);
}

function columnGroups(header: SheetRow, body: readonly SheetRow[]): number[][] {
  const titles = header.cells.map((cell) => normalizeText(textOf(cell)));
  const width = Math.max(header.cells.length, ...body.map(({ cells }) => cells.length));
  const groups: number[][] = [[]];
  let isAfterGap = false;
  for (let index = 0; index < width; index += 1) {
    if ([header, ...body].every(({ cells }) => isBlank(cells[index]))) {
      isAfterGap = true;
      continue;
    }
    if (isAfterGap) {
      const titlesBefore = new Set(groups.at(-1)?.map((before) => titles[before]));
      if (titles.some((title, at) => at >= index && title !== "" && titlesBefore.has(title))) groups.push([]);
    }
    groups.at(-1)?.push(index);
    isAfterGap = false;
  }
  return groups.filter(({ length }) => length > 1);
}

function createTable(
  sheetName: string,
  header: SheetRow,
  titles: Cell[],
  indexes: readonly number[],
  body: readonly SheetRow[],
  { words, meaningOf }: Vocabulary,
): Table {
  const used = indexes.filter((index) => meaningOf(textOf(header.cells[index])).meaning !== "ignored");
  const rows = body.filter(({ cells }) => !used.some((index) => isTotal(textOf(cells[index]), words)));
  const columns = indexes.map((index): Column => {
    const heading = header.cells[index];
    const title = cleanText(textOf(heading));
    return {
      index,
      title,
      heading,
      ...meaningOf(title),
      amounts: rows.filter(({ cells }) => hasAmount(cells[index])).length,
    };
  });
  return {
    id: `${sheetName}/${header.number}/${indexes[0] ?? 0}`,
    sheetName,
    titles,
    columns: columns.filter(({ meaning }) => meaning !== "personal"),
    rows,
  };
}

function hasAmount(cell: Cell | undefined): boolean {
  return cell?.kind === "number" || amountText(textOf(cell)) !== null;
}

export function distinctTexts(table: Table, { index }: Column): string[] {
  const texts = table.rows.map(({ cells }) => cleanText(textOf(cells[index])));
  return [...new Set(texts.filter((text) => text !== ""))];
}

export function isDeliveryTitle(meaning: ColumnMeaning | null): boolean {
  return meaning === "deliveryDate" || meaning === "anyDate";
}

export function headingDate({ heading, meaning }: Column, words: SpreadsheetWords): DateReading | null {
  return meaning === null || isDeliveryTitle(meaning) ? readDate(heading, words) : null;
}

export function shareOfNames(texts: readonly string[], kind: NameKind, names: NameMatchers): number {
  if (texts.length === 0) return 0;
  const total = texts.reduce((sum, text) => {
    const match = names[kind](text);
    return sum + (match.kind === "certain" ? 1 : match.kind === "similar" ? 0.5 : 0);
  }, 0);
  return total / texts.length;
}

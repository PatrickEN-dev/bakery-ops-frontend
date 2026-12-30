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
  return headers.flatMap((header, index) => {
    const body = rows.slice(header.at + 1, headers[index + 1]?.at);
    const titles = titleCells(rows.slice((headers[index - 1]?.at ?? -1) + 1, header.at));
    return columnGroups(header.row, body).map((columns) =>
      createTable(sheet.name, header.row, titles, columns, body, vocabulary),
    );
  });
}

function titleCells(rowsAbove: readonly SheetRow[]): Cell[] {
  const filled = rowsAbove.map(({ cells }) => cells.filter((cell) => cell !== undefined && !isBlank(cell)));
  const lastDataRow = filled.findLastIndex((cells) => cells.length > MOST_TITLE_CELLS);
  return filled.slice(lastDataRow + 1).flatMap((cells) => cells.flatMap((cell) => cell ?? []));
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
  const meaningful = headingCells(cells, vocabulary);
  return meaningful >= LEAST_HEADER_CELLS && meaningful / filled.length >= LEAST_HEADER_SHARE;
}

function headingCells(cells: readonly (Cell | undefined)[], { words, meaningOf, names }: Vocabulary): number {
  const members = { customer: 0, product: 0, date: 0 };
  const similar = { customer: 0, product: 0, date: 0 };
  let named = 0;
  for (const cell of cells) {
    const text = textOf(cell);
    if (names.customer(text).kind === "certain") members.customer += 1;
    else if (names.product(text).kind === "certain") members.product += 1;
    else if (meaningOf(text)) named += 1;
    else if (readDate(cell, words)) members.date += 1;
    else if (names.customer(text).kind === "similar") similar.customer += 1;
    else if (names.product(text).kind === "similar") similar.product += 1;
  }
  const counts = HEADING_KINDS.map((kind) => (members[kind] > 0 ? members[kind] + similar[kind] : 0));
  return named + Math.max(...counts);
}

function columnGroups(header: SheetRow, body: readonly SheetRow[]): number[][] {
  const titleAt = (index: number) => normalizeText(textOf(header.cells[index]));
  const width = Math.max(header.cells.length, ...body.map(({ cells }) => cells.length));
  const groups: number[][] = [[]];
  let isAfterGap = false;
  for (let index = 0; index < width; index += 1) {
    if ([header, ...body].every(({ cells }) => isBlank(cells[index]))) {
      isAfterGap = true;
      continue;
    }
    const titlesBefore = groups.at(-1)?.map(titleAt) ?? [];
    const repeats = header.cells.some(
      (_, at) => at >= index && titleAt(at) !== "" && titlesBefore.includes(titleAt(at)),
    );
    if (isAfterGap && repeats) groups.push([]);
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
  const rows = body.filter(({ cells }) => !indexes.some((index) => isTotal(textOf(cells[index]), words)));
  const columns = indexes.map((index): Column => {
    const heading = header.cells[index];
    const title = cleanText(textOf(heading));
    return {
      index,
      title,
      heading,
      meaning: title === "" ? null : meaningOf(title),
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

export function headingDate({ heading, meaning }: Column, words: SpreadsheetWords): DateReading | null {
  return meaning === null || meaning === "deliveryDate" ? readDate(heading, words) : null;
}

export function shareOfNames(texts: readonly string[], kind: NameKind, names: NameMatchers): number {
  if (texts.length === 0) return 0;
  const total = texts.reduce((sum, text) => {
    const match = names[kind](text);
    return sum + (match.kind === "certain" ? 1 : match.kind === "similar" ? 0.5 : 0);
  }, 0);
  return total / texts.length;
}

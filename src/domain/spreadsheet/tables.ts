import { filledCells, firstTitleRow, headersIn, isData, isDeliveryTitle } from "./headers";
import { NAME_KINDS, type NameKind, type NameMatchers, type Vocabulary } from "./names";
import { sectionsOf, type Section } from "./sections";
import { textOf, type Cell, type Sheet, type SheetRow } from "./sheet";
import { pastIn, unitOver } from "./statements";
import { readTitleRow, titlesOver, type ColumnRange, type TitleRow, type Titles } from "./titles";
import { fallsOn, hasAmount, isBlank, readDate, type DateReading } from "./values";
import {
  cleanText,
  isTotal,
  withoutTotal,
  normalizeText,
  unitIn,
  type ColumnMeaning,
  type SpreadsheetWords,
  type UnitName,
} from "./words";

export type Column = {
  index: number;
  title: string;
  meaning: ColumnMeaning | null;
  isClear: boolean;
  heading: Cell | undefined;
  unitBelow: string;
  amounts: number;
};

export type Table = {
  id: string;
  sheetName: string;
  titles: Titles;
  pastTitles: string[];
  unitAbove: UnitName | null;
  columns: Column[];
  sections: Section[];
  rows: SheetRow[];
};

type Block = {
  titleRows: readonly TitleRow[];
  daysAbove: SheetRow | undefined;
  header: SheetRow;
  units: SheetRow | undefined;
  body: readonly SheetRow[];
};

type ColumnGroup = { own: number[]; shared: number[] };

export function findTables({ name, rows: allRows }: Sheet, vocabulary: Vocabulary): Table[] {
  const rows = allRows.filter(({ cells }) => cells.some((cell) => !isBlank(cell)));
  const headers = headersIn(rows, vocabulary);
  const isProduct = (cell: Cell | undefined) => vocabulary.names.product(textOf(cell)).kind === "certain";
  const sheetName = readTitleRow({ number: 0, cells: [{ kind: "text", text: name }] }, vocabulary);
  const tables: Table[] = [];
  let tablesAbove: Table[] = [];
  let units: SheetRow | undefined;
  for (const [index, header] of headers.entries()) {
    const { row, at } = header;
    const [previous, next] = [headers[index - 1], headers[index + 1]];
    const rowAbove = rows[at - 1];
    const daysAbove = rowAbove && datesTheWeekdays(rowAbove, row, vocabulary) ? rowAbove : undefined;
    const titlesFrom = previous ? firstTitleRow(rows, previous, at, vocabulary) : 0;
    const titleRows = rows
      .slice(titlesFrom, Math.max(0, daysAbove ? at - 1 : at))
      .filter(({ cells }) => !cells.some(hasAmount) || !cells.some(isProduct))
      .map((title) => readTitleRow(title, vocabulary));
    const [first, ...others] = rows.slice(at + 1, next && firstTitleRow(rows, header, next.at, vocabulary));
    const hasUnits = first !== undefined && holdsOnlyUnits(first, vocabulary);
    if (hasUnits) units = first;
    else if (!previous || titleKey(previous.row) !== titleKey(row)) units = undefined;
    const block = { titleRows, daysAbove, header: row, units, body: hasUnits || !first ? others : [first, ...others] };
    const groups = columnGroups(block, vocabulary);
    tablesAbove = groups.map((group, order) => {
      const range = { from: (order > 0 && group.own[0]) || 0, to: groups[order + 1]?.own[0] ?? Infinity };
      return createTable(name, sheetName, block, group, range, tablesAbove[order] ?? tablesAbove.at(-1), vocabulary);
    });
    tables.push(...tablesAbove);
  }
  return tables;
}

function datesTheWeekdays({ cells }: SheetRow, header: SheetRow, { words }: Vocabulary): boolean {
  const weekdays = header.cells.flatMap((cell, index) => {
    const reading = readDate(cell, words);
    return reading?.kind === "weekday" ? { index, weekday: reading.weekday } : [];
  });
  return weekdays.length > 0 && weekdays.every(({ index, weekday }) => fallsOn(readDate(cells[index], words), weekday));
}

function titleKey({ cells }: SheetRow): string {
  return cells.map((cell) => normalizeText(textOf(cell))).join("|");
}

function holdsOnlyUnits({ cells }: SheetRow, { words }: Vocabulary): boolean {
  return filledCells(cells).every((cell) => {
    const text = normalizeText(textOf(cell));
    return !text.includes(" ") && unitIn(text, words) !== null;
  });
}

function columnGroups({ titleRows, header, body }: Block, { meaningOf }: Vocabulary): ColumnGroup[] {
  const titles = header.cells.map((cell) => normalizeText(textOf(cell)));
  const namesRows = header.cells.map((cell) => NAME_KINDS.some((kind) => kind === meaningOf(textOf(cell)).meaning));
  const width = Math.max(header.cells.length, ...body.map(({ cells }) => cells.length));
  let group: ColumnGroup = { own: [], shared: [] };
  const groups = [group];
  const statements = titleRows.filter(({ days, namesCustomer }) => days.length > 0 || namesCustomer);
  const titledColumns = new Set(statements.flatMap(({ cells }) => cells.map(({ index }) => index)));
  let isAfterGap = false;
  for (let index = 0; index < width; index += 1) {
    if ([header, ...body].every(({ cells }) => isBlank(cells[index]))) {
      isAfterGap = true;
      continue;
    }
    const isTitled = titledColumns.has(index);
    if (isAfterGap || isTitled || namesRows[index]) {
      const { own, shared } = group;
      const titlesBefore = new Set(own.map((before) => titles[before]));
      const isRepeated = (title: string) => title !== "" && titlesBefore.has(title);
      const isNextList = isAfterGap
        ? titles.slice(index).some(isRepeated)
        : titles.slice(index, index + 2).every(isRepeated) &&
          body.some(({ cells }) => own.some((before) => hasAmount(cells[before])));
      if (isNextList) {
        const beforeTheList = own.slice(
          0,
          own.findIndex((before) => titles[before] === titles[index]),
        );
        group = { own: [], shared: isAfterGap ? [] : [...shared, ...beforeTheList] };
        groups.push(group);
      }
    }
    group.own.push(index);
    isAfterGap = false;
  }
  return groups;
}

function createTable(
  name: string,
  sheetName: TitleRow,
  { titleRows, daysAbove, header, units, body }: Block,
  { own, shared }: ColumnGroup,
  range: ColumnRange,
  above: Table | undefined,
  vocabulary: Vocabulary,
): Table {
  const { words, meaningOf, names } = vocabulary;
  const isTotalRow = ({ cells }: SheetRow) =>
    used.some((index) => {
      const text = textOf(cells[index]);
      return isTotal(text, words) || names.customer(withoutTotal(text, words)).kind === "certain";
    });
  const indexes = [...shared, ...own];
  const used = indexes.filter((index) => meaningOf(textOf(header.cells[index])).meaning !== "ignored");
  const titles = titlesOver(
    titleRows,
    range,
    sheetName,
    { daysOfAll: above?.titles.daysOfAll ?? [], lastDays: above?.sections.at(-1)?.days ?? [] },
    vocabulary,
  );
  const sections = sectionsOf(
    { customer: titles.customer, unknownName: null, days: titles.days },
    header,
    body.filter((row) => !isTotalRow(row)),
    indexes,
    vocabulary,
  );
  const rows = sections.flatMap((section) => section.rows);
  const columns = indexes.map((index): Column => {
    const cell = header.cells[index];
    const title = cleanText(textOf(cell));
    return {
      index,
      title,
      heading: readDate(cell, words)?.kind === "weekday" && daysAbove ? daysAbove.cells[index] : cell,
      unitBelow: textOf(units?.cells[index]),
      ...meaningOf(title),
      amounts: rows.filter(({ cells }) => hasAmount(cells[index])).length,
    };
  });
  const notes = body.filter((row) => !isData(row, header, vocabulary)).flatMap(({ cells }) => cells.map(textOf));
  const pastTitles = pastIn([...titles.texts, ...notes], words);
  return {
    id: `${name}/${header.number}/${own[0] ?? 0}`,
    sheetName: name,
    titles,
    pastTitles: pastTitles.length > 0 ? pastTitles : (above?.pastTitles ?? []),
    unitAbove: unitOver(titles.texts, words) ?? above?.unitAbove ?? null,
    columns: columns.filter(({ meaning }) => meaning !== "personal"),
    sections,
    rows,
  };
}

export function distinctTexts(table: Table, { index }: Column): string[] {
  const texts = table.rows.map(({ cells }) => cleanText(textOf(cells[index])));
  return [...new Set(texts.filter((text) => text !== ""))];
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

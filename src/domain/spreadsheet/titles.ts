import type { Vocabulary } from "./names";
import { textOf, type Cell, type SheetRow } from "./sheet";
import { customerIn, daysIn, type StatedDay } from "./statements";
import { isBlank } from "./values";

export type TitleRow = { cells: { index: number; cell: Cell }[]; days: StatedDay[]; namesCustomer: boolean };

export type ColumnRange = { from: number; to: number };

export type Titles = { texts: string[]; customer: string | null; days: StatedDay[]; daysOfAll: StatedDay[] };

export function readTitleRow({ cells }: SheetRow, vocabulary: Vocabulary): TitleRow {
  const filled = cells.flatMap((cell, index) => (cell === undefined || isBlank(cell) ? [] : { index, cell }));
  const own = filled.map(({ cell }) => cell);
  return { cells: filled, days: daysIn(own, vocabulary.words), namesCustomer: customerIn(own, vocabulary) !== null };
}

export function titlesOver(
  rows: readonly TitleRow[],
  { from, to }: ColumnRange,
  sheetName: TitleRow,
  above: { daysOfAll: readonly StatedDay[]; lastDays: readonly StatedDay[] },
  vocabulary: Vocabulary,
): Titles {
  const parts = rows.map((row) => {
    const inRange = row.cells.filter(({ index }) => from <= index && index < to);
    const own = (inRange.length > 0 ? inRange : row.cells).map(({ cell }) => cell);
    const isWhole = own.length === row.cells.length;
    const ownDays = isWhole || row.days.length === 0 ? row.days : daysIn(own, vocabulary.words);
    return { own, days: ownDays.length > 0 ? ownDays : row.days.map(cannotVouch) };
  });
  const cells = parts.flatMap(({ own }) => own);
  const days = parts.flatMap((part) => part.days);
  const customerAt = rows.findIndex(({ namesCustomer }) => namesCustomer);
  const beside = parts[customerAt];
  const hasDays = days.some(({ month }) => month === null);
  const daysOfAll = hasDays
    ? parts.slice(0, customerAt === -1 ? undefined : customerAt).flatMap((part) => part.days)
    : [...above.daysOfAll];
  const onlyNamesCustomers = cells.every((cell) => customerIn([cell], vocabulary) !== null);
  const daysAbove = above.lastDays.map((day) =>
    cells.length === 0 || (onlyNamesCustomers && daysOfAll.includes(day)) ? day : cannotVouch(day),
  );
  const withName = [...sheetName.cells.map(({ cell }) => cell), ...cells];
  return {
    texts: withName.map(textOf),
    customer: customerIn(withName, vocabulary) ?? (beside ? textOf(beside.own[0]) : null),
    days: [...sheetName.days, ...days, ...(hasDays ? [] : daysAbove)],
    daysOfAll,
  };
}

function cannotVouch(day: StatedDay): StatedDay {
  return { ...day, canVouch: false };
}

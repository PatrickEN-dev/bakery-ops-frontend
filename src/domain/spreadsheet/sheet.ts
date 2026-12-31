import type { IsoDate } from "../calendar";

export type Cell = { mergedFrom?: number } & (
  | { kind: "text"; text: string }
  | { kind: "number"; number: number }
  | { kind: "date"; date: IsoDate }
  | { kind: "unreadable" }
);

export type WrittenValue = string | number | { date: IsoDate };

export type SheetRow = { number: number; cells: (Cell | undefined)[] };

export type Sheet = { name: string; isHidden: boolean; hiddenCount: number; rows: readonly SheetRow[] };

export type ColumnFormat = "text" | "whole" | "decimal" | "money" | "date";

export type SheetColumn = { title: string; format: ColumnFormat; width: number };

export type SheetValue = string | number | null;

export type SheetContent = {
  name: string;
  isHidden?: boolean;
  columns: readonly SheetColumn[];
  rows: readonly (readonly SheetValue[])[];
};

export const EXPORTED_VALUES_SHEET = "_exported";

export function columnLetters(index: number): string {
  const rest = Math.floor(index / 26);
  return (rest > 0 ? columnLetters(rest - 1) : "") + String.fromCharCode(65 + (index % 26));
}

export function textOf(cell: Cell | undefined): string {
  return cell?.kind === "text" ? cell.text : "";
}

export function writtenValue(cell: Cell | undefined): WrittenValue {
  if (cell?.kind === "date") return { date: cell.date };
  return cell?.kind === "number" ? cell.number : textOf(cell);
}

export function cellText(cell: Cell | undefined): string {
  const written = writtenValue(cell);
  return typeof written === "object" ? written.date : String(written);
}

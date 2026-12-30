import { isPriceKind } from "../data-change";
import type { Ask } from "./questions";
import type { Layout, Meaning } from "./recognition";
import { cellText, textOf, type SheetRow } from "./sheet";
import type { Amount, Failure, Unit } from "./stored-value";
import type { Column, Table } from "./tables";
import { amountText, decimalMarkOf, readAmount } from "./values";
import { cleanText, sizeInGrams, unitIn, withoutSize, type SpreadsheetWords } from "./words";

export type AmountReader = (cells: SheetRow["cells"], column: Column) => Amount | Failure | null;

export function createAmountReader(
  table: Table,
  layout: Layout,
  meaning: Meaning,
  words: SpreadsheetWords,
  ask: Ask,
): AmountReader {
  const digitsIn = ({ index }: Column) =>
    table.rows.flatMap(({ cells }) => amountText(textOf(cells[index]))?.digits ?? []);
  const tableMark = decimalMarkOf(table.columns.flatMap(digitsIn));

  function unitInTitle({ title }: Column): string {
    if (layout.across === null) return title;
    return layout.across === "product" ? withoutSize(title) : "";
  }

  function unitOf(unitText: string, column: Column, cells: SheetRow["cells"]): Unit {
    const unitCell = layout.units ? textOf(cells[layout.units.index]) : "";
    for (const text of [unitText, unitInTitle(column), unitCell]) {
      const grams = sizeInGrams(text);
      const name = grams === null ? unitIn(text, words) : "pack";
      if (name) return { name, grams };
    }
    return { name: cleanText(unitCell) === "" ? meaning.unit : "unknown", grams: null };
  }

  return (cells, column) => {
    const cell = cells[column.index];
    if (cell?.kind === "number" && cell.number < 0) return { failure: "out-of-range", detail: cellText(cell) };
    if (cell?.kind === "number") return { amount: cell.number, unit: unitOf("", column, cells) };

    const detail = cellText(cell);
    const typed = amountText(detail);
    if (!typed) {
      const isNegative = amountText(detail.replace(/^\s*[-–—−]/, "")) !== null;
      return { failure: isNegative ? "out-of-range" : "not-a-number", detail };
    }
    if (typed.isMoney && !isPriceKind(meaning.kind)) return { failure: "unknown-unit", detail };
    const amount = readAmount(typed.digits, decimalMarkOf(digitsIn(column)) ?? tableMark);
    const isUnitKnown = typed.unitText === "" || unitIn(typed.unitText, words) !== null;
    if (amount === null || !isUnitKnown) return { failure: "not-a-number", detail };
    const unit = unitOf(typed.unitText, column, cells);
    if (amount !== "unclear") return { amount, unit };

    const isCount = (meaning.kind === "orders" || meaning.kind === "plan") && (unit.name ?? "count") === "count";
    if (isCount) return { amount: Number(typed.digits.replaceAll(/[.,]/g, "")), unit };
    const answer = ask({
      id: `mark/${table.id}/${column.index}`,
      type: "decimal-mark",
      sheetName: table.sheetName,
      title: column.title,
      example: typed.digits,
    });
    const confirmed = answer === "," || answer === "." ? readAmount(typed.digits, answer) : null;
    return typeof confirmed === "number" ? { amount: confirmed, unit } : null;
  };
}

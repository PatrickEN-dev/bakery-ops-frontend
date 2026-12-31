import { isPriceKind } from "../data-change";
import type { Layout, Meaning } from "./recognition";
import { cellText, textOf, writtenValue, type SheetRow } from "./sheet";
import type { Amount, Failure, Unit } from "./stored-value";
import type { Column, Table } from "./tables";
import { amountText, DECIMAL_MARKS, decimalMarkOf, readAmount, type DecimalMark } from "./values";
import { cleanText, sizeInGrams, unitIn, withoutSize, type SpreadsheetWords } from "./words";

export type UnclearAmount = { digits: string; readings: { mark: DecimalMark; amount: Amount }[] };

const COUNTED_TOGETHER = ["dozen", "hundred", "thousand"] as const;
const WEIGHTS = ["kilogram", "gram"] as const;
const SIZE_IN_A_NAME = /\d[\d.,]*\s*\p{L}+|(?<!\p{L})g(?!\p{L})/giu;

type AmountReader = (cells: SheetRow["cells"], column: Column) => Amount | UnclearAmount | Failure;

export function createAmountReader(
  table: Table,
  layout: Layout,
  meaning: Meaning,
  words: SpreadsheetWords,
): AmountReader {
  const digitsIn = ({ index }: Column) =>
    table.rows.flatMap(({ cells }) => amountText(textOf(cells[index]))?.digits ?? []);
  const markOfColumn = new Map(meaning.amounts.map((column) => [column, decimalMarkOf(digitsIn(column))]));
  const markOfTable = decimalMarkOf(table.columns.flatMap(digitsIn));
  const sharedCells = isPriceKind(meaning.kind) ? new Set() : cellsOfSeveralItems(table, layout, meaning);

  function unitInTitle({ title }: Column): string {
    if (layout.across === null || meaning.kind === "stock") return title;
    return layout.across === "product" ? withoutSize(title) : "";
  }

  function unitOf(unitText: string, column: Column, cells: SheetRow["cells"]): Unit {
    const unitCell = layout.units ? textOf(cells[layout.units.index]) : "";
    for (const text of [unitText, column.unitBelow, unitInTitle(column), unitCell]) {
      const grams = sizeInGrams(text);
      const name = grams === null ? unitIn(text, words) : "pack";
      if (name) return { name, grams };
    }
    if (cleanText(unitCell) !== "") return { name: "unknown", grams: null };
    const item = layout.names.product ?? layout.names.ingredient;
    const itemText = item ? textOf(cells[item.index]) : "";
    const weight = () => unitIn(itemText.replaceAll(SIZE_IN_A_NAME, " "), words, WEIGHTS);
    return { name: meaning.unit ?? unitIn(itemText, words, COUNTED_TOGETHER) ?? weight(), grams: null };
  }

  return (cells, column) => {
    const cell = cells[column.index];
    if (sharedCells.has(mergeOf(cells, column))) return { failure: "merged-number", detail: writtenValue(cell) };
    if (cell?.kind === "number" && cell.number < 0) return { failure: "out-of-range", detail: writtenValue(cell) };
    if (cell?.kind === "number") return { amount: cell.number, unit: unitOf("", column, cells) };

    const detail = writtenValue(cell);
    const text = cellText(cell);
    const typed = amountText(text);
    if (!typed) {
      const isNegative = amountText(text.replace(/^\s*[-–—−]/, "")) !== null;
      return { failure: isNegative ? "out-of-range" : "not-a-number", detail };
    }
    if (typed.isMoney && !isPriceKind(meaning.kind)) return { failure: "unknown-unit", detail };
    const amount = readAmount(typed.digits, markOfColumn.get(column) ?? markOfTable);
    const isUnitKnown = typed.unitText === "" || unitIn(typed.unitText, words) !== null;
    if (amount === null || !isUnitKnown) return { failure: "not-a-number", detail };
    const unit = unitOf(typed.unitText, column, cells);
    if (amount !== "unclear") return { amount, unit };

    const isInUnits = meaning.kind === "orders" || meaning.kind === "plan" || meaning.kind === "sales";
    const isCount = isInUnits && (unit.name ?? "count") === "count";
    if (isCount) return { amount: Number(typed.digits.replaceAll(/[.,]/g, "")), unit };
    const readings = DECIMAL_MARKS.flatMap((mark) => {
      const reading = readAmount(typed.digits, mark);
      return typeof reading === "number" ? [{ mark, amount: { amount: reading, unit } }] : [];
    });
    return { digits: typed.digits, readings };
  };
}

function cellsOfSeveralItems({ rows }: Table, { names, dates, bakeDates }: Layout, { amounts }: Meaning): Set<string> {
  const describing = [...Object.values(names), dates, bakeDates].filter((column) => column !== undefined);
  const merged = rows.flatMap(({ cells }) =>
    amounts.flatMap((column) => {
      const merge = mergeOf(cells, column);
      return merge ? [{ merge, item: describing.map(({ index }) => cellText(cells[index])).join("\n") }] : [];
    }),
  );
  const items = Map.groupBy(merged, ({ merge }) => merge);
  return new Set(
    [...items].flatMap(([merge, [first, ...others]]) =>
      others.some(({ item }) => item !== first?.item) ? [merge] : [],
    ),
  );
}

function mergeOf(cells: SheetRow["cells"], { index }: Column): string | null {
  const mergedFrom = cells[index]?.mergedFrom;
  return mergedFrom === undefined ? null : `${index}/${mergedFrom}`;
}

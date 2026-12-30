import { describe, expect, it } from "vitest";
import type { ImportSource } from "@/domain/spreadsheet/import-context";
import type { Cell, Sheet } from "@/domain/spreadsheet/sheet";
import { MAX_CELLS, MAX_COLUMNS, MAX_ROWS } from "@/files/limits";
import { planWith, untouchedSource, WEDNESDAY_BAKE } from "./test-bakery";

type Row = readonly (string | null)[];

const TIMES_LARGER = 10;
const MARGIN = 1.5;
const FULL_ROWS = Math.floor(MAX_CELLS / MAX_COLUMNS);

const listOf = <Item>(length: number, make: (index: number) => Item) => Array.from({ length }, (_, at) => make(at));
const titles = ["Cliente", "Produto", "Entrega", "Quantidade"];
const order = (index: number) => ["Arco do Vale", index % 2 ? "Ciabatta" : "Pão francês", "11/03/2027", `${index % 7}`];
const across = (name: string) => listOf(MAX_COLUMNS - 2, () => name);

function countReads(rows: readonly Row[], source: ImportSource, mostReads = Infinity): number {
  let reads = 0;
  const counted = (text: string | null): Cell | undefined =>
    text === null
      ? undefined
      : new Proxy<Cell>(
          { kind: "text", text },
          {
            get(cell, key) {
              reads += 1;
              if (reads > mostReads) throw new Error(`More than ${mostReads} reads`);
              return Reflect.get(cell, key);
            },
          },
        );
  const sheet: Sheet = {
    name: "S",
    isHidden: false,
    hiddenCount: 0,
    rows: rows.map((cells, index) => ({ number: index + 1, cells: cells.map(counted) })),
  };
  planWith([sheet], source);
  return reads;
}

describe("the work to plan the largest files", () => {
  it.each<[string, number, (size: number) => Row[]]>([
    ["orders in a list", MAX_ROWS, (count) => [titles, ...listOf(count - 1, order)]],
    [
      "products across",
      MAX_ROWS,
      (count) => [
        ["Entrega", "Pão francês", "Ciabatta", "Pão de queijo", "Pão de forma"],
        ...listOf(count - 1, (index) => ["11/03/2027", `${index % 7}`, "20", "30", "40"]),
      ],
    ],
    [
      "days across",
      MAX_ROWS,
      (count) => [
        ["Produto", "12/03/2027", "13/03/2027", "14/03/2027", "15/03/2027"],
        ...listOf(count - 1, (index) => ["Ciabatta", `${index % 7}`, "20", "30", "40"]),
      ],
    ],
    [
      "one customer in every column",
      FULL_ROWS,
      (count) => [
        ["Produto", "Entrega", ...across("Arco do Vale")],
        ...listOf(count - 1, () => ["Ciabatta", "11/03/2027", ...across("100")]),
      ],
    ],
    [
      "columns that can all be the stock",
      FULL_ROWS,
      (count) => [["Ingrediente", ...across("Saldo")], ...listOf(count - 1, () => ["Sal", ...across("12,5")])],
    ],
    ["a header in every row", MAX_ROWS, (count) => listOf(count, () => titles)],
    ["a short header in every row", MAX_ROWS, (count) => listOf(count, () => ["Produto", "Quantidade"])],
    ["a header above each row", MAX_ROWS, (count) => listOf(count, (index) => (index % 2 ? order(index) : titles))],
    [
      "a header below each title",
      MAX_ROWS,
      (count) => listOf(count, (index) => (index % 2 ? ["Produto", "Quantidade"] : [`Loja ${index}`])),
    ],
    [
      "wide headers with empty columns between",
      FULL_ROWS,
      (count) => listOf(count, () => listOf(MAX_COLUMNS, (at) => ["Produto", "Quantidade", null][at % 3] ?? null)),
    ],
    [
      "tables side by side",
      FULL_ROWS,
      (count) => [
        listOf(MAX_COLUMNS, (at) => ["Produto", "Preço de venda", null][at % 3] ?? null),
        ...listOf(count - 1, () => listOf(MAX_COLUMNS, (at) => ["Ciabatta", "1,10", null][at % 3] ?? null)),
      ],
    ],
    [
      "titles above the orders",
      MAX_ROWS,
      (count) => [...listOf(count - 2, (index) => [`Loja ${index}`]), titles, order(1)],
    ],
    [
      "a different text in every cell",
      FULL_ROWS,
      (count) => listOf(count, (row) => listOf(MAX_COLUMNS, (at) => `Pão ${row} ${at}`)),
    ],
    [
      "more and more customers in a row",
      MAX_COLUMNS,
      (count) => [
        ["Produto", "Entrega", ...listOf(count, () => "Arco do Vale")],
        ...listOf(100, () => ["Ciabatta", "11/03/2027", ...listOf(count, () => "100")]),
      ],
    ],
    [
      "more and more tables side by side",
      MAX_COLUMNS,
      (count) => listOf(100, () => listOf(count, (at) => ["Produto", "Quantidade", null][at % 3] ?? null)),
    ],
  ])("grows with the file and not faster: %s", async (_, largest, rowsOf) => {
    const source = await untouchedSource(WEDNESDAY_BAKE);
    const reads = countReads(rowsOf(largest / TIMES_LARGER), source);
    expect(() => countReads(rowsOf(largest), source, reads * TIMES_LARGER * MARGIN)).not.toThrow();
  });
});

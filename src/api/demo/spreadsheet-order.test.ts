import { describe, expect, it } from "vitest";
import type { Sheet } from "@/domain/spreadsheet/sheet";
import { planWith, sheetsIn, summaryOf, untouchedSource, WEDNESDAY_BAKE } from "./test-bakery";

const files: [string, string][] = [
  [
    "orders with units, a repeated line and unknown names",
    "Cód.;Entrega;Cliente;Produto;Qtde;Un\n1;11/03;Arco do Vale;Pão francês;155;dz\n1;11/03;Lua de Quintal;Pão francês;920;un\n1;11/03;Lua de Quintal;Pão francês;920;un\n2;11/03;Mercado Azul;Ciabatta;50;un\n3;11/03;Farol de Papel;Pão de queijo;4,5;kg\n4;12/03;Campo Sereno;Pão doce;160;un",
  ],
  [
    "orders without a date and with names that look alike",
    "Cliente;Produto;Quantidade\nArco do Vale;Pão francês integral;200\nArco do Vale;Pão francês;1850\nHosp. Campo Serreno;Pão doce;160\nLua de Quintal;Pão francês;920",
  ],
  [
    "one column per product",
    "Entrega;Cliente;Pão francês;Ciabatta;Pão doce;Total\n11/03;Arco do Vale;1850;;210;2060\n11/03;Farol de Papel;110;70;;180\n11/03;Total;1960;70;210;2240",
  ],
  [
    "a plan with one row per day",
    "Data;Produto;Previsão\n12/03/2027;Pão francês;3900\n13/03/2027;Pão francês;4300\n13/03/2027;Ciabatta;310\n25/03/2027;Ciabatta;300",
  ],
  [
    "a stock count with several units",
    "Produto;Un;Qtd mínima;Saldo atual\nFarinha de trigo;kg;400;1.262,50\nFermento fresco;cx;2;3,5\nSal;g;5000;32.500\nÓleo de soja;L;10;22",
  ],
  [
    "the price list of a supplier",
    "Cód.;Descrição;Unid;Preço\n56;ACUCAR CRISTAL SC 25KG;SC;R$ 82,00\n57;SAL SC 25KG;SC;R$ 410,00\n58;MARGARINA CX 24X500G;CX;R$ 190,00\n59;DETERGENTE 5L;GL;R$ 19,90\n60;FARINHA DE TRIGO COMUM SC 25KG;SC;R$ 91,00",
  ],
  [
    "sale prices next to a cost and a margin",
    "Produto;Custo unitário;Margem;Preço de venda\nPão francês;0,16;72%;0,60\nPão brioche;0,81;51%;1,70\nPão de forma;1,68;72%;6,10",
  ],
];

const reversed = <Item>(items: readonly Item[]): Item[] => items.toReversed();
const rotated = <Item>(items: readonly Item[], by: number): Item[] => [...items.slice(by), ...items.slice(0, by)];

function arrangements({ rows, ...sheet }: Sheet): Sheet[] {
  const [header, ...body] = rows;
  if (!header) return [];
  const columns = header.cells.map((_, index) => index);
  const columnOrders = [columns, reversed(columns), ...columns.slice(1).map((by) => rotated(columns, by))];
  const rowOrders = [body, reversed(body), rotated(body, 1), rotated(reversed(body), 2)];
  return columnOrders.flatMap((order) =>
    rowOrders.map((lines) => ({
      ...sheet,
      rows: [header, ...lines].map(({ cells }, index) => ({
        number: index + 1,
        cells: order.map((column) => cells[column]),
      })),
    })),
  );
}

describe("the order of rows and columns", () => {
  it.each(files)("does not change what is read from %s", async (_, text) => {
    const source = await untouchedSource(WEDNESDAY_BAKE);
    const [sheet] = await sheetsIn(text);
    if (!sheet) throw new Error("no sheet");
    const result = (arranged: Sheet) => {
      const plan = planWith([arranged], source);
      const { tables, changes } = summaryOf(plan);
      return {
        tables,
        changes,
        unchangedCount: plan.unchangedCount,
        questions: plan.questions.map(({ type }) => type).toSorted(),
        leftOut: plan.leftOut.map((leftOut) => JSON.stringify({ ...leftOut, row: 0 })).toSorted(),
      };
    };
    const expected = result(sheet);
    expect(Object.keys(expected.changes).length + expected.questions.length).toBeGreaterThan(0);
    const others = arrangements(sheet);
    expect(others.length).toBeGreaterThan(12);
    for (const other of others) expect(result(other)).toEqual(expected);
  });
});

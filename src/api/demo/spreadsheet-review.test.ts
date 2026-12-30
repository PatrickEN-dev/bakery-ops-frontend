import { describe, expect, it } from "vitest";
import { isNewValue } from "@/domain/spreadsheet/import-plan";
import { pickingList } from "@/domain/production-run";
import {
  exportedFile,
  newValues,
  openBakery,
  planFor,
  planWith,
  sheetsIn,
  summaryOf,
  untouchedSource,
  WEDNESDAY_BAKE,
} from "./test-bakery";
import { setValues, type WantedValue } from "./test-changes";

const DATED_HEADER = "Entrega;Cliente;Produto;Quantidade";

describe("the review of a file", () => {
  it("tells apart what is new, what changes and what is equal", async () => {
    const { current } = await untouchedSource(WEDNESDAY_BAKE);
    const units = current.run.orders.find(
      ({ customerId, productId }) => customerId === "lua" && productId === "french-roll",
    )?.units;
    const text = `${DATED_HEADER}\n11/03;Arco do Vale;Ciabatta;40\n11/03;Arco do Vale;Pão francês;1850\n11/03;Lua de Quintal;Pão francês;${units}`;
    const plan = await planFor(text);
    expect(plan.changes.map((change) => [change.target, isNewValue(change)])).toEqual([
      [{ kind: "orders", customerId: "arco", productId: "ciabatta" }, true],
      [{ kind: "orders", customerId: "arco", productId: "french-roll" }, false],
    ]);
    expect(plan.unchangedCount).toBe(1);
  });

  it("compares a plan with the average on screen and remembers that nothing was typed", async () => {
    const { plannedDeliveries } = await untouchedSource(WEDNESDAY_BAKE);
    const average =
      plannedDeliveries[0]?.quantities.find(({ productId }) => productId === "french-roll")?.suggestedUnits ?? 0;
    const text = `Dia;Pão francês;Pão doce\n12/03/2027;${average};620`;
    const plan = await planFor(text);
    expect(plan.unchangedCount).toBe(1);
    expect(plan.changes).toMatchObject([{ target: { kind: "plan", productId: "sweet-bun" }, from: null, to: 620 }]);
  });

  it("shows the name of the file only when it is written differently", async () => {
    const text = `${DATED_HEADER}\n11/03;Arco do Vale;CACETINHO;1850\n11/03;Lua de Quintal;PÃO FRANCÊS;920`;
    expect((await planFor(text)).changes.map(({ otherName }) => otherName)).toEqual(["CACETINHO", null]);
  });

  it("gives the reasons of the recognition and the columns that were not used, without the private ones", async () => {
    const text =
      "Cód.;Entrega;Cliente;CPF;Produto;Quantidade;Obs.\n1;11/03;Arco do Vale;000;Pão francês;1850;\n2;11/03;Lua de Quintal;000;Pão francês;920;\n3;11/03;Campo Sereno;000;Pão francês;410;\n4;11/03;Mercado Azul;000;Pão francês;?;cedo";
    expect((await planFor(text)).tables).toMatchObject([
      {
        status: "recognized",
        score: { knownNames: 4, names: 5 },
        unusedColumns: [
          { title: "Cód.", letters: "A" },
          { title: "Obs.", letters: "G" },
        ],
      },
    ]);
  });

  it("does not list a column that is empty, or that only had the customers above their breads", async () => {
    const text = "Cliente;Produto;Entrega;Quantidade;Obs.\nArco do Vale;;;;\n;Pão francês;11/03;1850;";
    expect((await planFor(text)).tables).toMatchObject([{ status: "recognized", unusedColumns: [] }]);
  });

  it("lists the sheets that were not used and counts the hidden rows of the ones that were", async () => {
    const [orders] = await sheetsIn(`${DATED_HEADER}\n11/03;Arco do Vale;Pão francês;1850`, "Pedidos.csv");
    const [payroll] = await sheetsIn("Funcionário;Salário\nPessoa A;2300", "Folha.csv");
    if (!orders || !payroll) throw new Error("no sheets");
    const sheets = [
      { ...orders, hiddenCount: 3 },
      payroll,
      { name: "Preços", isHidden: true, hiddenCount: 5, rows: [] },
    ];
    const plan = planWith(sheets, await untouchedSource(WEDNESDAY_BAKE));
    expect(plan.tables.map(({ sheetName, status }) => [sheetName, status])).toEqual([
      ["Pedidos", "recognized"],
      ["Folha", "unrelated"],
      ["Preços", "hidden"],
    ]);
    expect(plan.hiddenCount).toBe(3);
  });

  it("does not choose between two tables with different numbers for one item", async () => {
    const text =
      "Produto;Preço de venda\nPão francês;0,60\nPão doce;0,80\n\nProduto;Preço de venda\nPão francês;0,65\nPão doce;0,80";
    expect(summaryOf(await planFor(text))).toEqual(
      expect.objectContaining({
        changes: { "sale-prices/sweet-bun": 80 },
        leftOut: ["conflict 2", "conflict 6", "repeated 7"],
      }),
    );
  });
});

describe("the limits of the site", () => {
  const order = (units: string) => `${DATED_HEADER}\n11/03;Arco do Vale;Ciabatta;${units}`;
  const salt = (kilograms: string) => `Ingrediente;Saldo kg\nSal;${kilograms}`;
  const price = (reais: string) => `Ingrediente;Preço da embalagem\nSal;${reais}`;

  it.each([
    ["orders", order("99999"), { "orders/arco/ciabatta": 99_999 }, order("100000")],
    ["the stock", salt("99999,000"), { "stock/salt": 99_999_000 }, salt("99999,001")],
    ["prices", price("99.999,99"), { "pack-prices/salt": 9_999_999 }, price("100.000,00")],
    ["prices that are too low", price("0,01"), { "pack-prices/salt": 1 }, price("0,00")],
  ])("accepts the last valid number of %s and leaves the next one out", async (_, valid, changes, invalid) => {
    const answers = { "value/pack-prices/salt": "yes", "value/stock/salt": "yes" };
    expect(newValues(await planFor(valid, { answers }))).toEqual(changes);
    expect(summaryOf(await planFor(invalid, { answers }))).toEqual(
      expect.objectContaining({ changes: {}, leftOut: ["out-of-range 2"] }),
    );
  });
});

describe("a negative number", () => {
  const withQuantity = (quantity: string) =>
    sheetsIn(`${DATED_HEADER}\n11/03;Arco do Vale;Ciabatta;${quantity}\n11/03;Trilho Manso;Ciabatta;140`);

  it.each(["-50", "(50)", "- 50"])("written as %s is left out and never made positive", async (quantity) => {
    const plan = planWith(await withQuantity(quantity), await untouchedSource(WEDNESDAY_BAKE));
    expect(newValues(plan)).toEqual({ "orders/trilho/ciabatta": 140 });
    expect(plan.leftOut.map(({ row }) => row)).toEqual([2]);
  });

  it("in a cell with a number is left out as out of range", async () => {
    const sheets = (await withQuantity("50")).map((sheet) => ({
      ...sheet,
      rows: sheet.rows.map((row) =>
        row.number === 2
          ? { ...row, cells: [...row.cells.slice(0, 3), { kind: "number" as const, number: -50 }] }
          : row,
      ),
    }));
    expect(summaryOf(planWith(sheets, await untouchedSource(WEDNESDAY_BAKE)))).toEqual(
      expect.objectContaining({
        changes: { "orders/trilho/ciabatta": 140 },
        leftOut: ["out-of-range 2"],
      }),
    );
  });
});

describe("after picking is confirmed", () => {
  it("leaves changed orders out as locked, and still accepts an export without a change", async () => {
    const { api, read } = openBakery();
    const { source } = await read();
    const { run, catalog } = source.current;
    const picked = pickingList(run.orders, catalog);
    await setValues(
      api,
      ...picked.map(({ ingredientId }): WantedValue => [{ kind: "stock", ingredientId }, 5_000_000]),
    );
    await api.confirmPicking({ productionDate: run.productionDate, picked });
    const { source: locked, exportData } = await read();
    const [edited, untouched] = [
      await sheetsIn(`${DATED_HEADER}\n11/03;Arco do Vale;Pão francês;1850`),
      await exportedFile(exportData, "pt-BR"),
    ];
    expect(summaryOf(planWith(edited, locked))).toEqual(
      expect.objectContaining({ changes: {}, leftOut: ["locked 2"] }),
    );
    expect(summaryOf(planWith(untouched, locked))).toEqual(
      expect.objectContaining({ changes: {}, questions: [], leftOut: [] }),
    );
  });
});

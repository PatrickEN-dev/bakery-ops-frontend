import { describe, expect, it } from "vitest";
import { undoOf, type DataChange, type DataTarget } from "@/domain/data-change";
import { PAST_SPECIAL_ORDERS, type ReportedDelivery } from "@/domain/history";
import { textOf, type Sheet } from "@/domain/spreadsheet/sheet";
import { exportedFile, openBakery, planFor, planWith, summaryOf, WEDNESDAY_BAKE } from "./test-bakery";
import { changesTo } from "./test-changes";

const productionDate = WEDNESDAY_BAKE;
const deliveryDate = "2027-03-09";

type MissingSale = { customerId: string; productId: string; dispatchedUnits: number };

function missingIn(history: readonly ReportedDelivery[]): MissingSale[] {
  return history.flatMap(({ productId, sales }) =>
    sales.flatMap(({ customerId, dispatchedUnits, soldUnits }) =>
      soldUnits === null ? [{ customerId, productId, dispatchedUnits }] : [],
    ),
  );
}

const targetOf = ({ customerId, productId }: MissingSale): DataTarget => ({
  kind: "sales",
  deliveryDate,
  customerId,
  productId,
});

async function bakeryWithMissingSales() {
  const { api, saved, read } = openBakery();
  const { exportData, source } = await read();
  const file = await exportedFile(exportData, "pt-BR", ["sales"]);
  return { api, saved, read, file, source, missing: missingIn(exportData.history) };
}

function withMissingSold(sheets: readonly Sheet[], sold: (delivered: number, customer: string) => number): Sheet[] {
  return sheets.map((sheet) => ({
    ...sheet,
    rows: sheet.rows.map((row) => {
      const [date, customer, product, delivered, units, value] = row.cells;
      if (delivered?.kind !== "number" || units?.kind === "number") return row;
      const number = sold(delivered.number, textOf(customer));
      return { ...row, cells: [date, customer, product, delivered, { kind: "number" as const, number }, value] };
    }),
  }));
}

describe("the sales sheet with the missing sales filled in", () => {
  it("brings only what had no answer, keeps it after a reload, and the undo leaves it without an answer", async () => {
    const { api, saved, read, file, source, missing } = await bakeryWithMissingSales();
    expect(missing.length).toBeGreaterThan(1);
    const plan = planWith(
      withMissingSold(file, (delivered) => delivered - 1),
      source,
    );
    expect(summaryOf(plan)).toMatchObject({ tables: ["recognized sales"], questions: [], leftOut: [] });
    expect(plan.changes.map(({ target, from, to }) => ({ target, from, to }))).toEqual(
      missing.map((sale) => ({ target: targetOf(sale), from: null, to: sale.dispatchedUnits - 1 })),
    );

    const changes: DataChange[] = plan.changes.map(({ target, from, to }) => ({ target, from, to }));
    await api.applyChanges({ productionDate, changes });
    expect(saved).toHaveLength(1);
    const { current } = (await read()).source;
    expect(missingIn(current.history)).toEqual([]);
    const back = undoOf(changes, current);
    expect(back.keptCount).toBe(0);
    await api.applyChanges({ productionDate, changes: back.changes });
    expect(missingIn((await read()).exportData.history)).toEqual(missing);
  });

  it("takes a zero as an answer: nothing was sold", async () => {
    const { file, source, missing } = await bakeryWithMissingSales();
    const plan = planWith(
      withMissingSold(file, () => 0),
      source,
    );
    expect(plan.changes.map(({ to }) => to)).toEqual(missing.map(() => 0));
  });

  it("leaves out the whole answer of a customer that sold more than it received", async () => {
    const { file, source, missing } = await bakeryWithMissingSales();
    const [first] = missing;
    const own = missing.filter(({ customerId }) => customerId === first?.customerId);
    let filled = 0;
    const plan = planWith(
      withMissingSold(file, (delivered) => (filled++ === 0 ? delivered + 1 : delivered)),
      source,
    );
    expect(plan.leftOut.map(({ reason }) => reason)).toEqual([
      "more-than-delivered",
      ...own.slice(1).map(() => "incomplete-answer"),
    ]);
    expect(plan.changes).toHaveLength(missing.length - own.length);
  });
});

describe("a table of sales", () => {
  const header = "Data de entrega;Cliente;Produto;Vendido";

  it("is refused where the sale has an answer, where there was no delivery, and where a product is missing", async () => {
    const plan = await planFor(
      [
        header,
        "08/03/2027;Supermercado Arco do Vale;Pão francês;1",
        "11/03/2027;Supermercado Arco do Vale;Pão francês;1",
        "13/03/2026;Supermercado Arco do Vale;Pão francês;1",
        "09/03/2027;Restaurante Trilho Manso;Ciabatta;1",
      ].join("\n"),
    );
    expect(summaryOf(plan)).toEqual({
      tables: ["recognized sales"],
      changes: {},
      questions: [],
      leftOut: ["not-delivered 3", "not-delivered 4", "already-answered 2", "incomplete-answer 5"],
    });
  });

  it("does not change the special orders that were already delivered", async () => {
    const { source } = await openBakery().read();
    const past = source.current.history.find(({ sales }) =>
      sales.some(({ customerId }) => customerId === PAST_SPECIAL_ORDERS),
    );
    const product = source.current.catalog.products.find(({ id }) => id === past?.productId);
    const rows = ["Encomendas", "Arco do Vale"].map(
      (customer) => `${past?.deliveryDate};${customer};${product?.name};1`,
    );
    const { changes, leftOut } = await planFor([header, ...rows].join("\n"));
    expect(changes).toEqual([]);
    expect(leftOut).toContainEqual(
      expect.objectContaining({
        reason: "already-answered",
        target: expect.objectContaining({ customerId: PAST_SPECIAL_ORDERS }),
      }),
    );
  });

  it("asks which day it is when a date can be read in two ways", async () => {
    const rows = `${header}\n02/03/2027;Supermercado Arco do Vale;Pão francês;1`;
    const text = rows.replace("02/03", "03/02");
    expect((await planFor(text)).questions).toMatchObject([
      { type: "date-order", dayFirst: "02-03", monthFirst: "03-02" },
    ]);
  });

  it.each([
    ["without the date", "Cliente;Produto;Vendido\nCafé Trilho;Pão francês;1"],
    ["by the day of the bake", "Fornada;Cliente;Produto;Vendido\n09/03/2027;Café Trilho;Pão francês;1"],
    ["without the customer", "Data de entrega;Produto;Vendido\n09/03/2027;Pão francês;1"],
    ["of what came back", "Data de entrega;Cliente;Produto;Devolvido\n09/03/2027;Café Trilho;Pão francês;1"],
  ])("is not imported %s", async (_, text) => {
    expect((await planFor(text)).tables).toMatchObject([{ status: "export-only", kind: "history" }]);
  });
});

describe("sales sent to the api", () => {
  it.each<[string, (list: DataChange[]) => DataChange[], string]>([
    ["with a product missing", (list) => list.slice(1), "unknown-item"],
    ["above the delivery", (list) => list.map((change) => ({ ...change, to: 99_999 })), "leftover-exceeds-delivery"],
    [
      "with one of them empty",
      ([first, ...rest]) => (first ? [{ ...first, to: null }, ...rest] : []),
      "invalid-number",
    ],
    ["that are not a number", (list) => list.map((change) => ({ ...change, to: 1.5 })), "invalid-number"],
  ])("are refused %s, and nothing is saved", async (_, change, code) => {
    const { api, saved, missing } = await bakeryWithMissingSales();
    const [first] = missing;
    const own = missing.filter(({ customerId }) => customerId === first?.customerId);
    const changes = change(
      await changesTo(
        api,
        own.map((sale) => [targetOf(sale), 1]),
      ),
    );
    await expect(api.applyChanges({ productionDate, changes })).rejects.toMatchObject({ code });
    expect(saved).toEqual([]);
  });

  it("do not replace an answer that is already there", async () => {
    const { api, missing } = await bakeryWithMissingSales();
    const answer = await changesTo(
      api,
      missing.map((sale) => [targetOf(sale), 1]),
    );
    await api.applyChanges({ productionDate, changes: answer });
    const other = answer.map((change) => ({ ...change, from: 1, to: 0 }));
    await expect(api.applyChanges({ productionDate, changes: other })).rejects.toMatchObject({ code: "stale-values" });
  });
});

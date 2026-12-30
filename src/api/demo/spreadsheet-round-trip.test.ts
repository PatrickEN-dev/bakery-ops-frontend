import { describe, expect, it } from "vitest";
import { targetKey } from "@/domain/data-change";
import { EDITABLE_SHEETS } from "@/domain/spreadsheet/export-sheets";
import { EXPORTED_VALUES_SHEET, textOf, type Cell, type Sheet } from "@/domain/spreadsheet/sheet";
import { LANGUAGES } from "@/i18n/languages";
import { localizationFor } from "@/i18n/localization";
import { exportedFile, newValues, openBakery, planWith, summaryOf } from "./test-bakery";

const { workbook } = localizationFor("pt-BR").messages.spreadsheets;

async function bakeryWithExtremeValues(date: string) {
  const { api, read } = openBakery(date);
  const { productionDate } = await api.getProductionRun();
  const [firstDay] = (await read()).source.plannedDeliveries;
  await api.setOrderQuantities({
    productionDate,
    quantities: [{ customerId: "arco", productId: "french-roll", units: 99_999 }],
  });
  await api.setPlannedQuantities({
    productionDate,
    changes: [{ deliveryDate: firstDay?.deliveryDate ?? "", productId: "ciabatta", units: 0 }],
  });
  await api.setPrices({
    packPrices: [{ ingredientId: "soybean-oil", packPriceCents: 9_999_999 }],
    salePrices: [{ productId: "ciabatta", salePriceCents: 0 }],
  });
  await api.countStock({ counts: [{ ingredientId: "salt", grams: 12_345 }] });
  return { api, read };
}

function withNumber(
  sheets: readonly Sheet[],
  sheetName: string,
  rowName: string,
  title: string,
  number: number,
): Sheet[] {
  return sheets.map((sheet) => {
    if (sheet.name !== sheetName) return sheet;
    const column = sheet.rows[0]?.cells.findIndex((cell) => textOf(cell) === title);
    const typed: Cell = { kind: "number", number };
    const rows = sheet.rows.map((row) =>
      row.cells.some((cell) => textOf(cell) === rowName)
        ? { ...row, cells: row.cells.map((cell, index) => (index === column ? typed : cell)) }
        : row,
    );
    return { ...sheet, rows };
  });
}

const bakes = [
  ["a Wednesday", "2026-08-12"],
  ["a Saturday, whose bake has two deliveries", "2026-08-15"],
  ["Christmas eve, whose bake has two deliveries", "2026-12-24"],
  ["the last bakes of a year", "2026-12-30"],
] as const;
const everyExport = LANGUAGES.flatMap((language) => bakes.map(([name, date]) => [language, name, date] as const));

describe("an export that nobody edited", () => {
  it.each(everyExport)("in %s, on %s, changes and asks nothing in either language", async (language, _, date) => {
    const { read } = await bakeryWithExtremeValues(date);
    const { exportData, source } = await read(language);
    const file = await exportedFile(exportData, language);
    const valueCount =
      source.current.run.orders.length +
      source.plannedDeliveries.flatMap(({ quantities }) => quantities).length +
      2 * source.current.catalog.ingredients.length +
      source.current.catalog.products.length;
    for (const reader of LANGUAGES) {
      const plan = planWith(file, (await read(reader)).source);
      expect(summaryOf(plan)).toMatchObject({ changes: {}, questions: [], leftOut: [] });
      expect(plan.unchangedCount).toBe(valueCount);
    }
  });

  it("recognises every sheet, also the ones that are not imported", async () => {
    const { exportData, source } = await openBakery().read();
    expect(summaryOf(planWith(await exportedFile(exportData, "pt-BR"), source)).tables).toEqual([
      "recognized orders",
      "recognized plan",
      "recognized stock",
      "recognized pack-prices",
      "recognized sale-prices",
      "export-only purchases",
      "export-only recipes",
      "export-only history",
      "export-only history",
      "export-only history",
    ]);
  });
});

describe("an export that was edited", () => {
  it("brings back only the edited number", async () => {
    const { exportData, source } = await openBakery().read();
    const file = await exportedFile(exportData, "pt-BR");
    const { sheets, columns } = workbook;
    const edited = [
      { sheet: sheets.stock, row: "Sal", title: columns.inStock, typed: 12.345, change: { "stock/salt": 12_345 } },
      {
        sheet: sheets["pack-prices"],
        row: "Sal",
        title: columns.packPrice,
        typed: 41.9,
        change: { "pack-prices/salt": 4_190 },
      },
      {
        sheet: sheets["sale-prices"],
        row: "Ciabatta",
        title: columns.salePrice,
        typed: 1.01,
        change: { "sale-prices/ciabatta": 101 },
      },
      {
        sheet: sheets.orders,
        row: "Hospital Campo Sereno",
        title: "Ciabatta",
        typed: 70,
        change: { "orders/campo/ciabatta": 70 },
      },
    ];
    for (const { sheet, row, title, typed, change } of edited) {
      const plan = planWith(withNumber(file, sheet, row, title, typed), source);
      expect(summaryOf(plan)).toMatchObject({ changes: change, questions: [], leftOut: [] });
    }
  });
});

describe("an old export", () => {
  async function changedBakery() {
    const { api, read } = openBakery();
    const file = await exportedFile((await read()).exportData, "pt-BR");
    const old = (await read()).source.current;
    await api.countStock({ counts: [{ ingredientId: "salt", grams: 77_000 }] });
    await api.setPrices({ packPrices: [], salePrices: [{ productId: "ciabatta", salePriceCents: 99 }] });
    const oldValues = {
      "stock/salt": old.balances.find(({ ingredientId }) => ingredientId === "salt")?.grams,
      "sale-prices/ciabatta": old.catalog.products.find(({ id }) => id === "ciabatta")?.salePriceCents,
    };
    return { file, oldValues, source: (await read()).source };
  }

  it("asks once before bringing old values back, shows them, and does not bring them without a yes", async () => {
    const { file, oldValues, source } = await changedBakery();
    const plan = planWith(file, source);
    expect(plan.questions).toEqual([
      {
        id: "older-values",
        type: "older-values",
        values: [
          { target: { kind: "stock", ingredientId: "salt" }, before: 77_000, after: oldValues["stock/salt"] },
          { target: { kind: "sale-prices", productId: "ciabatta" }, before: 99, after: 95 },
        ],
      },
    ]);
    expect(plan.changes).toEqual([]);
    expect(plan.leftOut).toEqual([]);
    const refused = planWith(file, source, { "older-values": "no" });
    expect(refused).toMatchObject({ changes: [], questions: plan.questions });
    expect(refused.leftOut.map(({ reason }) => reason)).toEqual(["kept-value", "kept-value"]);
  });

  it("brings the old values back when the answer is yes", async () => {
    const { file, oldValues, source } = await changedBakery();
    const plan = planWith(file, source, { "older-values": "yes" });
    expect(newValues(plan)).toEqual(oldValues);
    expect(plan.questions.map(({ id }) => id)).toEqual(["older-values"]);
  });

  it("applies the one price that was edited in it and none of the old values", async () => {
    const { file, source } = await changedBakery();
    const { sheets, columns } = workbook;
    const edited = withNumber(file, sheets["pack-prices"], "Sal", columns.packPrice, 41.9);
    const plan = planWith(edited, source);
    expect(newValues(plan)).toEqual({ "pack-prices/salt": 4_190 });
    expect(plan.questions.map(({ type }) => type)).toEqual(["older-values"]);
  });

  it("asks about an old price that is very different from the new one, and never answers that nothing changed", async () => {
    const { api, read } = openBakery();
    const file = await exportedFile((await read()).exportData, "pt-BR");
    await api.setPrices({ packPrices: [], salePrices: [{ productId: "french-roll", salePriceCents: 580 }] });
    const { source } = await read();
    const target = { kind: "sale-prices", productId: "french-roll" };
    expect(planWith(file, source).questions).toEqual([
      { id: "older-values", type: "older-values", values: [{ target, before: 580, after: 58 }] },
    ]);
    const restored = planWith(file, source, { "older-values": "yes" });
    expect(newValues(restored)).toEqual({ "sale-prices/french-roll": 58 });
    expect(restored.questions).toHaveLength(1);
  });

  it("mentions an old order that can no longer change, because picking was confirmed", async () => {
    const { api, read } = openBakery();
    const file = await exportedFile((await read()).exportData, "pt-BR");
    const { productionDate } = await api.getProductionRun();
    const quantities = [{ customerId: "arco", productId: "french-roll", units: 2_000 }];
    await api.setOrderQuantities({ productionDate, quantities });
    const { source } = await read();
    const picked = { ...source.current.run, stage: "picked" as const, picked: [] };
    const locked = { ...source, current: { ...source.current, run: picked } };
    const target = { kind: "orders", customerId: "arco", productId: "french-roll" };
    expect(planWith(file, locked)).toMatchObject({
      changes: [],
      questions: [],
      leftOut: [{ reason: "locked", sheetName: workbook.sheets.orders, target, value: 1_900 }],
    });
  });

  it("leaves yesterday's orders out, because they belong to another bake", async () => {
    const yesterday = await exportedFile((await openBakery("2027-03-10").read()).exportData, "pt-BR");
    const { source } = await openBakery("2027-03-11").read();
    const plan = planWith(yesterday, source);
    expect(plan.changes).toEqual([]);
    expect(plan.questions.map(({ type }) => type)).toEqual(["older-values"]);
    const orders = plan.leftOut.filter(({ sheetName }) => sheetName === workbook.sheets.orders);
    expect(orders).toHaveLength(source.current.run.orders.length);
    expect(new Set(plan.leftOut.map(({ reason }) => reason))).toEqual(new Set(["other-bake", "other-week"]));
  });

  it("reads a file normally when somebody deleted the hidden sheet", async () => {
    const { file, oldValues, source } = await changedBakery();
    const visible = file.filter(({ name }) => name !== EXPORTED_VALUES_SHEET);
    expect(summaryOf(planWith(visible, source))).toMatchObject({ changes: oldValues, questions: [] });
  });
});

describe("the file of one subject", () => {
  it.each(EDITABLE_SHEETS)(
    "with %s says nothing about the other subjects, not even in its hidden sheet",
    async (kind) => {
      const { exportData, source } = await openBakery().read();
      const file = await exportedFile(exportData, "pt-BR", [kind]);
      const keys = file
        .find(({ name }) => name === EXPORTED_VALUES_SHEET)
        ?.rows.slice(1)
        .map(({ cells }) => textOf(cells[0]));
      expect(file.map(({ name }) => name)).toEqual([workbook.sheets[kind], EXPORTED_VALUES_SHEET]);
      expect(keys?.length).toBeGreaterThan(0);
      expect(keys?.filter((key) => !key.startsWith(`${kind}/`))).toEqual([]);
      const plan = planWith(file, source);
      expect(summaryOf(plan)).toMatchObject({ changes: {}, questions: [], leftOut: [] });
      expect(plan.unchangedCount).toBe(keys?.length);
    },
  );
});

describe("applying what an export brings", () => {
  it("leaves nothing to change when the same file is chosen again", async () => {
    const { api, read } = openBakery();
    const { exportData, source } = await read();
    const { sheets, columns } = workbook;
    const file = await exportedFile(exportData, "pt-BR");
    const edited = withNumber(file, sheets.stock, "Sal", columns.inStock, 12.345);
    const { changes } = planWith(edited, source);
    expect(changes.map(({ target }) => targetKey(target))).toEqual(["stock/salt"]);
    const { productionDate } = source.current.run;
    await api.applyChanges({ productionDate, changes: changes.map(({ target, from, to }) => ({ target, from, to })) });
    expect(summaryOf(planWith(edited, (await read()).source))).toMatchObject({
      changes: {},
      questions: [],
      leftOut: [],
    });
  });
});

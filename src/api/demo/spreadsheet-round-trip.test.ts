import { describe, expect, it } from "vitest";
import { addDays } from "@/domain/calendar";
import { isBread, isRegular } from "@/domain/catalog";
import { targetKey, type DataTarget } from "@/domain/data-change";
import { answeredSales } from "@/domain/history";
import { summarizeEarnings } from "@/domain/sales";
import { unitsOf } from "@/domain/production-run";
import { EDITABLE_SHEETS, type ExportSheet } from "@/domain/spreadsheet/export-sheets";
import type { ImportSource } from "@/domain/spreadsheet/import-context";
import { cellText, EXPORTED_VALUES_SHEET, textOf, type Cell, type Sheet } from "@/domain/spreadsheet/sheet";
import { LANGUAGES } from "@/i18n/languages";
import { localizationFor } from "@/i18n/localization";
import { exportedFile, newValues, openBakery, planFor, planWith, summaryOf } from "./test-bakery";
import { setValues } from "./test-changes";
import { countTheNight, dispatchTheNight, pickTheNight } from "./test-steps";

const { workbook } = localizationFor("pt-BR").messages.spreadsheets;

const regularOrders = ({ catalogs, current }: ImportSource) => {
  const regularIds = catalogs.flatMap(({ customers }) => customers.filter(isRegular).map(({ id }) => id));
  return current.run.orders.filter(({ customerId }) => regularIds.includes(customerId));
};

async function bakeryWithExtremeValues(date: string) {
  const { api, read } = openBakery(date);
  const [firstDay] = (await read()).source.plannedDeliveries;
  await setValues(
    api,
    [{ kind: "orders", customerId: "arco", productId: "french-roll" }, 99_999],
    [{ kind: "plan", deliveryDate: firstDay?.deliveryDate ?? "", productId: "ciabatta" }, 0],
    [{ kind: "pack-prices", ingredientId: "soybean-oil" }, 9_999_999],
    [{ kind: "sale-prices", productId: "ciabatta" }, 1],
    [{ kind: "stock", ingredientId: "salt" }, 12_345],
  );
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
      regularOrders(source).length +
      source.plannedDeliveries.flatMap(({ quantities }) => quantities).length +
      2 * source.current.catalog.ingredients.length +
      source.current.catalog.products.length +
      exportData.history.flatMap(({ sales }) => sales.filter(({ soldUnits }) => soldUnits !== null)).length;
    for (const reader of LANGUAGES) {
      const plan = planWith(file, (await read(reader)).source);
      expect(summaryOf(plan)).toEqual(expect.objectContaining({ changes: {}, questions: [], leftOut: [] }));
      expect(plan.unchangedCount).toBe(valueCount);
    }
  });

  it("changes and asks nothing when a regular customer also has a special order for the night", async () => {
    const { api, read } = openBakery();
    const { productionDate } = (await read()).source.current.run;
    const [regular] = (await read()).exportData.catalog.customers;
    const after = {
      id: "breakfast",
      customerName: regular?.name ?? "",
      deliveryDate: addDays(productionDate, 1),
      items: [{ productId: "brigadeiro", units: 200 }],
      usualOrder: { customerId: regular?.id ?? "", isReplaced: false },
    };
    await api.saveSpecialOrder({ productionDate, before: null, after });
    const { exportData, source } = await read();
    const plan = planWith(await exportedFile(exportData, "pt-BR"), source);
    expect(summaryOf(plan)).toEqual(expect.objectContaining({ changes: {}, questions: [], leftOut: [] }));
  });

  it("recognises every sheet, also the ones that are not imported", async () => {
    const { exportData, source } = await openBakery().read();
    expect(summaryOf(planWith(await exportedFile(exportData, "pt-BR"), source)).tables).toEqual([
      "recognized orders",
      "recognized plan",
      "recognized stock",
      "recognized pack-prices",
      "recognized sale-prices",
      "export-only special-orders",
      "export-only purchases",
      "export-only recipes",
      "export-only history",
      "recognized sales",
      "export-only history",
      "export-only history",
      "export-only history",
      "export-only history",
      "export-only history",
      "export-only history",
      "export-only history",
      "export-only history",
    ]);
  });
});

describe("the sheets of the closed nights", () => {
  async function rowsOf(sheet: ExportSheet) {
    const { exportData } = await openBakery("2026-08-12").read();
    const [written] = await exportedFile(exportData, "pt-BR", [sheet]);
    return (written?.rows ?? []).map(({ cells }) => cells.map(cellText));
  }

  it("bring every rack with its lot, hours and temperatures", async () => {
    const [titles, ...racks] = await rowsOf("racks");
    const { columns } = workbook;
    expect(titles?.slice(0, 5)).toEqual([
      columns.bakeDate,
      columns.lot,
      columns.product,
      columns.produced,
      columns.mixerTime,
    ]);
    const hour = expect.stringMatching(/^\d\d:\d\d$/);
    const degrees = expect.stringMatching(/^\d\d$/);
    expect(racks.find(([, lot]) => lot === "1108-05")).toEqual([
      "2026-08-11",
      "1108-05",
      "Pão de forma",
      "118",
      ...[hour, degrees, hour, degrees, hour, degrees],
    ]);
  });

  it("bring what was lost in the storeroom, with its reason", async () => {
    const [titles, ...losses] = await rowsOf("storeroom-losses");
    const { columns } = workbook;
    expect(titles?.slice(0, 4)).toEqual([columns.date, columns.ingredient, columns.lossCause, columns.lost]);
    expect(losses.map(([, , reason]) => reason)).toContain("Estragou");
  });

  it("bring the stops of the oven and the lots that are still in the stock", async () => {
    const [, ...stops] = await rowsOf("stops");
    expect(stops.map(([night, place, , , cause, minutes]) => [night, place, cause, minutes])).toEqual([
      ["2026-07-31", "Forno", "Defeito na máquina", "55"],
      ["2026-08-06", "Forno", "Falta estante vazia", "15"],
    ]);
    const [, ...lots] = await rowsOf("ingredient-lots");
    expect(lots.length).toBeGreaterThan(0);
    expect(lots.every(([, , expiresOn]) => /^\d{4}-\d\d-\d\d$/.test(expiresOn ?? ""))).toBe(true);
  });
});

describe("the sheets of a night that was written down", () => {
  const productionDate = "2027-03-10";
  const night = { productionDate };

  async function writtenNight() {
    const { api, read } = openBakery(productionDate);
    const rowsOf = async (sheet: ExportSheet, date: string) => {
      const [written] = await exportedFile((await read()).exportData, "pt-BR", [sheet]);
      const rows = (written?.rows ?? []).map(({ cells }) => Array.from(cells, cellText));
      return rows.filter(([first]) => first === date);
    };
    await pickTheNight(api);
    const dough = { productId: "french-roll", number: 1, celsius: 23.5, pieceGrams: 62, by: "Ana" };
    const loaf = { productId: "white-loaf", number: 1, celsius: 24, pieceGrams: null, by: "" };
    await api.saveDough({ ...night, before: null, after: { ...dough, at: "2027-03-10T17:05:00.000Z" } });
    await api.saveDough({ ...night, before: null, after: { ...loaf, at: "2027-03-11T02:40:00.000Z" } });
    const readings = [
      { room: "cold-room" as const, celsius: 4.5 },
      { room: "proofing" as const, celsius: 27 },
    ];
    await api.recordRooms({ ...night, readings });
    const packing = { area: "packing" as const, oven: null, cause: "no-material" as const, minutes: 20 };
    const oven = { area: "oven" as const, oven: 2, cause: "power" as const, minutes: null };
    const startedAt = "2027-03-11T04:30:00.000Z";
    await api.saveStop({ ...night, before: null, after: { id: "stop-1", ...packing, startedAt } });
    await api.saveStop({ ...night, before: null, after: { id: "stop-2", ...oven, startedAt } });
    const crushed = { id: "loss-1", cause: "crushed" as const, destination: "loose" as const, cartNumber: null };
    await api.saveBreadLoss({ ...night, before: null, after: { ...crushed, productId: "white-loaf", units: 10 } });
    const { orders } = await api.getProductionRun();
    await countTheNight(api, { "white-loaf": unitsOf(orders, "white-loaf") + 30 });
    return { api, rowsOf };
  }

  it("bring its doughs, rooms and stops by the clock of the bakery, only after it is closed", async () => {
    const { api, rowsOf } = await writtenNight();
    for (const sheet of ["doughs", "rooms", "stops"] as const) expect(await rowsOf(sheet, productionDate)).toEqual([]);
    await dispatchTheNight(api);
    expect(await rowsOf("doughs", productionDate)).toEqual([
      [productionDate, "Pão francês", "1", "14:05", "23.5", "62", "Ana"],
      [productionDate, "Pão de forma", "1", "23:40", "24"],
    ]);
    expect(await rowsOf("rooms", productionDate)).toEqual([
      [productionDate, "Câmara fria", "12:00", "4.5"],
      [productionDate, "Estufa", "12:00", "27"],
    ]);
    expect(await rowsOf("stops", productionDate)).toEqual([
      [productionDate, "Embalagem", "", "01:30", "Falta embalagem", "20"],
      [productionDate, "Forno", "2", "01:30", "Falta de energia"],
    ]);
  });

  it("say where each lost bread went, also what was only left over", async () => {
    const { api, rowsOf } = await writtenNight();
    await dispatchTheNight(api, "donation");
    const losses = await rowsOf("losses", "2027-03-11");
    expect(losses.map((cells) => cells.slice(0, 5))).toEqual([
      ["2027-03-11", "Pão de forma", "Amassou ou deformou", "Venda a granel", "10"],
      ["2027-03-11", "Pão de forma", "Sobra da noite", "Doação", "30"],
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
      expect(summaryOf(plan)).toEqual(expect.objectContaining({ changes: change, questions: [], leftOut: [] }));
    }
  });
});

describe("an old export", () => {
  async function changedBakery() {
    const { api, read } = openBakery();
    const file = await exportedFile((await read()).exportData, "pt-BR");
    const old = (await read()).source.current;
    await setValues(
      api,
      [{ kind: "stock", ingredientId: "salt" }, 77_000],
      [{ kind: "sale-prices", productId: "ciabatta" }, 99],
    );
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
    const target: DataTarget = { kind: "sale-prices", productId: "french-roll" };
    await setValues(api, [target, 580]);
    const { source } = await read();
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
    const target: DataTarget = { kind: "orders", customerId: "arco", productId: "french-roll" };
    await setValues(api, [target, 2_000]);
    const { source } = await read();
    const picked = { ...source.current.run, stage: "picked" as const, picked: [], recipes: [] };
    const locked = { ...source, current: { ...source.current, run: picked } };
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
    expect(orders).toHaveLength(regularOrders(source).length);
    expect(new Set(plan.leftOut.map(({ reason }) => reason))).toEqual(
      new Set(["other-bake", "other-week", "not-delivered"]),
    );
  });

  it("reads a file normally when somebody deleted the hidden sheet", async () => {
    const { file, oldValues, source } = await changedBakery();
    const visible = file.filter(({ name }) => name !== EXPORTED_VALUES_SHEET);
    expect(summaryOf(planWith(visible, source))).toEqual(
      expect.objectContaining({ changes: oldValues, questions: [] }),
    );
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
      expect(summaryOf(plan)).toEqual(expect.objectContaining({ changes: {}, questions: [], leftOut: [] }));
      expect(plan.unchangedCount).toBe(keys?.length);
    },
  );
});

describe("the plan sheet", () => {
  it("has a column for each bread, and for nothing else", async () => {
    const { exportData } = await openBakery().read();
    const [plan] = await exportedFile(exportData, "pt-BR", ["plan"]);
    const breads = exportData.catalog.products.filter(isBread).map(({ name }) => name);
    expect(plan?.rows[0]?.cells.map(textOf)).toEqual([workbook.columns.deliveryDate, ...breads]);
  });

  it("leaves out a product that has no plan and brings the breads beside it", async () => {
    const plan = await planFor("Entrega;Pão francês;Pizza de mussarela\n12/03/2027;3.900;40");
    expect(summaryOf(plan)).toEqual({
      tables: ["recognized plan"],
      changes: { "plan/2027-03-12/french-roll": 3_900 },
      questions: [],
      leftOut: ["no-plan 2"],
    });
  });
});

describe("the sheet of special orders", () => {
  it("has a row for each product, in the order of the deliveries, with its units and its value", async () => {
    const { exportData } = await openBakery().read();
    const [sheet] = await exportedFile(exportData, "pt-BR", ["special-orders"]);
    const [header, ...rows] = (sheet?.rows ?? []).map(({ cells }) => cells);
    expect(header?.map(textOf)).toEqual(["Entrega", "Cliente", "Produto", "Unidades da encomenda", "Valor, R$"]);
    const contentOf = (cell?: Cell) => (cell?.kind === "number" ? cell.number : textOf(cell));
    expect(rows.map((cells) => cells.slice(1).map(contentOf))).toEqual([
      ["Escola Pé de Amora", "Pizza de mussarela", 40, 880],
      ["Marta Luneta", "Coxinha de frango", 1_000, 1_100],
      ["Buffet Lanterna de Vidro", "Brigadeiro", 500, 650],
      ["Buffet Lanterna de Vidro", "Pizza de mussarela", 30, 660],
    ]);
  });

  it("has no row for an order that was emptied in the orders of the night", async () => {
    const { api, read } = openBakery();
    await setValues(api, [{ kind: "orders", customerId: "special-1", productId: "mozzarella-pizza" }, 0]);
    const [sheet] = await exportedFile((await read()).exportData, "pt-BR", ["special-orders"]);
    const customers = sheet?.rows.slice(1).map(({ cells }) => textOf(cells[1]));
    expect(new Set(customers)).toEqual(new Set(["Marta Luneta", "Buffet Lanterna de Vidro"]));
  });
});

describe("the sales sheet", () => {
  it("has the units and the reais of each sale, and adds up to the sales of the site", async () => {
    const { exportData } = await openBakery().read();
    const [sales] = await exportedFile(exportData, "pt-BR", ["sales"]);
    const [header, ...rows] = sales?.rows ?? [];
    const titles = header?.cells.map(textOf) ?? [];
    expect(titles.slice(-3)).toEqual(["Entregue", "Vendido", "Vendido, R$"]);
    const reais = rows.map(({ cells }) => cells[titles.indexOf("Vendido, R$")]);
    const cents = reais.reduce((total, cell) => total + (cell?.kind === "number" ? cell.number * 100 : 0), 0);
    expect(Math.round(cents)).toBe(summarizeEarnings(answeredSales(exportData.history)).salesCents);
  });

  it.each([
    ["en", "Special orders"],
    ["pt-BR", "Encomendas"],
  ] as const)("names the past special orders as one customer in %s", async (language, name) => {
    const { exportData } = await openBakery().read(language);
    const [sales] = await exportedFile(exportData, language, ["sales"]);
    const customers = new Set(sales?.rows.slice(1).map(({ cells }) => textOf(cells[1])));
    const regular = exportData.catalog.customers.filter(isRegular);
    expect([...customers].toSorted()).toEqual([...regular.map((customer) => customer.name), name].toSorted());
  });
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
    expect(summaryOf(planWith(edited, (await read()).source))).toEqual(
      expect.objectContaining({
        changes: {},
        questions: [],
        leftOut: [],
      }),
    );
  });
});

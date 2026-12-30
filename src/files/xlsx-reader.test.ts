import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXPORTED_VALUES_SHEET, type Cell, type Sheet } from "@/domain/spreadsheet/sheet";
import { MAX_ROWS, MAX_TEXT_LENGTH } from "./limits";
import { rowsXml, sheetXml, textCell, workbookParts, zipOf, type SheetPart } from "./test-workbook";
import { readXlsx } from "./xlsx-reader";

const text = (value: string): Cell => ({ kind: "text", text: value });
const number = (value: number): Cell => ({ kind: "number", number: value });
const date = (value: string): Cell => ({ kind: "date", date: value });
const unreadable: Cell = { kind: "unreadable" };
const shared = (cell: Cell): Cell => ({ ...cell, mergedFrom: 2 });

const read = (sheets: readonly SheetPart[], extra?: { strings?: string; styles?: string }) =>
  readXlsx(zipOf(workbookParts(sheets, extra)));

const readFixture = (name: string) =>
  readXlsx(Uint8Array.from(readFileSync(new URL(`./fixtures/${name}`, import.meta.url))));

async function cellsOf(rows: string, around?: { before?: string; after?: string }) {
  const [sheet] = await read([{ xml: sheetXml(rows, around) }]);
  return sheet?.rows.map(({ cells }) => cells);
}

const row = (number: number, texts: readonly string[], attributes = "") =>
  `<row r="${number}"${attributes}>${texts.map((value, index) => (value ? textCell(`${"ABCDE"[index]}${number}`, value) : "")).join("")}</row>`;

describe("the cells of a workbook", () => {
  it.each<[string, string, Cell | undefined]>([
    ["a number", '<c r="A1"><v>12.5</v></c>', number(12.5)],
    ["a number written with an exponent", '<c r="A1"><v>1.5E3</v></c>', number(1_500)],
    ["text with entities", textCell("A1", "P&#227;o &amp; &lt;b&gt;"), text("Pão & <b>")],
    ["text with an escaped line break", textCell("A1", "a_x000A_b"), text("a\nb")],
    ["the saved result of a formula", '<c r="A1"><f>1500+300</f><v>1800</v></c>', number(1_800)],
    ["the saved text of a formula", '<c r="A1" t="str"><f>"Sal"</f><v>Sal</v></c>', text("Sal")],
    ["a formula without a saved result", '<c r="A1"><f>1+1</f></c>', unreadable],
    ["a formula that saved an empty text", '<c r="A1" t="str"><f>""</f><v></v></c>', unreadable],
    ["an empty text", '<c r="A1" t="inlineStr"><is> <t/></is></c>', undefined],
    ["an error", '<c r="A1" t="e"><f>NA()</f><v>#N/A</v></c>', unreadable],
    ["a true or false", '<c r="A1" t="b"><v>1</v></c>', unreadable],
    ["a date written as text by another program", '<c r="A1" t="d"><v>2027-03-11T00:00:00</v></c>', date("2027-03-11")],
    ["a header with the name of a JavaScript property", textCell("A1", "__proto__"), text("__proto__")],
  ])("reads %s", async (_, xml, cell) => {
    expect(await cellsOf(`<row r="1">${xml}${textCell("B1", "end")}</row>`)).toEqual([[cell, text("end")]]);
  });

  it("keeps the first characters of a very long text", async () => {
    const [[cell] = []] = (await cellsOf(`<row r="1">${textCell("A1", "x".repeat(MAX_TEXT_LENGTH + 1))}</row>`)) ?? [];
    expect(cell).toEqual(text("x".repeat(MAX_TEXT_LENGTH)));
  });

  it("joins the pieces of a shared text and skips its pronunciation", async () => {
    const strings = "<sst><si><t>Sal</t></si><si><r><t>Pão </t></r><r><t>doce</t></r><rPh><t>xx</t></rPh></si></sst>";
    const xml = sheetXml('<row r="1"><c r="A1" t="s"><v>1</v></c><c r="B1" t="s"><v>0</v></c></row>');
    const [sheet] = await read([{ xml }], { strings });
    expect(sheet?.rows).toEqual([{ number: 1, cells: [text("Pão doce"), text("Sal")] }]);
  });

  it("keeps the number of each row and the place of each cell when some are missing", async () => {
    const [sheet] = await read([
      { xml: sheetXml('<row r="4"><c r="C4"><v>1</v></c></row><row r="9"><c r="A9"><v>2</v></c></row>') },
    ]);
    expect(sheet?.rows.map(({ number: line, cells }) => [line, cells.findIndex(Boolean)])).toEqual([
      [4, 2],
      [9, 0],
    ]);
  });
});

describe("merged cells", () => {
  const rows = [row(1, ["Cliente", "Produto"]), row(2, ["Arco", "a"]), row(3, ["", "b"]), row(4, ["", "c"])].join("");
  const merge = (reference: string) => ({ after: `<mergeCells><mergeCell ref="${reference}"/></mergeCells>` });
  const firstColumn = async (reference: string) => (await cellsOf(rows, merge(reference)))?.map(([cell]) => cell);

  it("repeats a value down its merged cells, marked with the first row, and not below them", async () => {
    expect(await firstColumn("A2:A3")).toEqual([
      text("Cliente"),
      shared(text("Arco")),
      shared(text("Arco")),
      undefined,
    ]);
  });

  it("does not mark a merge that fills no other row", async () => {
    expect(await firstColumn("A4:A9")).toEqual([text("Cliente"), text("Arco"), undefined, undefined]);
    expect(await firstColumn("A2:A2")).toEqual([text("Cliente"), text("Arco"), undefined, undefined]);
  });

  it("does not repeat a title merged over several columns", async () => {
    expect(await cellsOf(row(1, ["Pedidos"]) + row(2, ["a", "b"]), merge("A1:B1"))).toEqual([
      [text("Pedidos")],
      [text("a"), text("b")],
    ]);
  });
});

describe("what is hidden", () => {
  it("skips hidden rows and columns and counts the ones that held something", async () => {
    const rows = [
      row(1, ["a", "b", "c"]),
      row(2, ["d", "e", "f"], ' hidden="1"'),
      row(3, ["", ""], ' hidden="1"'),
    ].join("");
    const columns = '<cols><col min="2" max="2" hidden="1"/><col min="4" max="16384" hidden="1"/></cols>';
    const [sheet] = await read([{ xml: sheetXml(rows, { before: columns }) }]);
    expect(sheet?.rows).toEqual([{ number: 1, cells: [text("a"), undefined, text("c")] }]);
    expect(sheet?.hiddenCount).toBe(2);
  });

  it("does not open hidden sheets, so an old archive does not use up the limits", async () => {
    const archive = sheetXml(rowsXml(MAX_ROWS + 1, "<c><v>1</v></c>"));
    const visible = { name: "Pedidos", xml: sheetXml(row(1, ["a"])) };
    const sheets = await read([
      { name: "2024", state: "hidden", xml: archive },
      visible,
      { name: "2025", state: "veryHidden", xml: "<broken" },
    ]);
    expect(sheets.map(({ name, isHidden, rows }) => [name, isHidden, rows.length])).toEqual([
      ["2024", true, 0],
      ["Pedidos", false, 1],
      ["2025", true, 0],
    ]);
  });

  it("opens the hidden sheet that an export of the site carries", async () => {
    const [sheet] = await read([{ name: EXPORTED_VALUES_SHEET, state: "hidden", xml: sheetXml(row(1, ["key"])) }]);
    expect(sheet).toMatchObject({ isHidden: true, rows: [{ cells: [text("key")] }] });
  });
});

describe("files saved by Excel", () => {
  const filled = ([sheet]: Sheet[]) => sheet?.rows.map(({ cells }) => cells) ?? [];

  it("tells dates from numbers by the format of the cell", async () => {
    const rows = filled(await readFixture("excel-number-formats.xlsx"));
    expect(rows).toHaveLength(22);
    for (const [cell, kind, format] of rows) {
      const expected = kind?.kind === "text" && kind.text === "date" ? date("2027-03-11") : number(46_457.5);
      expect(cell, JSON.stringify(format)).toEqual(expected);
    }
  });

  it("counts from 1904 when the workbook does", async () => {
    expect(filled(await readFixture("excel-1904-dates.xlsx"))).toEqual([
      [text("Entrega"), text("Quantidade")],
      [date("2027-03-11"), number(1_900)],
    ]);
  });

  it("reads results of formulas, merged names, a filter, a hidden column and a hidden sheet", async () => {
    const sheets = await readFixture("excel-formulas-and-merged-cells.xlsx");
    expect(filled(sheets)).toEqual([
      [text("Cliente"), text("Produto"), text("Quantidade"), undefined, text("Conferido")],
      [shared(text("Arco do Vale")), text("Pão francês"), number(1_800), undefined, unreadable],
      [shared(text("Arco do Vale")), text("Pão doce"), number(200), undefined, unreadable],
      [text("Lua de Quintal"), text("Pão francês"), number(900), undefined, unreadable],
    ]);
    expect(sheets.map(({ name, isHidden, hiddenCount }) => [name, isHidden, hiddenCount])).toEqual([
      ["Pedidos", false, 2],
      ["Arquivo", true, 0],
    ]);
  });
});

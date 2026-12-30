import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { FileProblem } from "./file-error";
import {
  MAX_CELLS,
  MAX_COLUMNS,
  MAX_ENTRIES,
  MAX_EXPANDED_BYTES,
  MAX_FILE_BYTES,
  MAX_ROWS,
  MAX_SHEETS,
  MAX_TEXT_LENGTH,
} from "./limits";
import { readSheets, type ReadResult } from "./spreadsheet-reader";
import { rowsXml, sheetXml, textCell, workbookParts, zipOf, type ZipPart } from "./test-workbook";

const oneCell = { xml: sheetXml('<row r="1"><c r="A1"><v>1</v></c></row>') };
const oldExcel = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0];
const picture = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d];

const workbook = (parts: readonly ZipPart[] = []) => zipOf([...workbookParts([oneCell]), ...parts]);
const text = (content: string) => new TextEncoder().encode(content);
const read = (bytes: Uint8Array<ArrayBuffer>, name: string) => readSheets(new File([bytes], name));
const problemOf = (result: ReadResult) => ("problem" in result ? result.problem : null);
const rowCounts = (result: ReadResult) => ("sheets" in result ? result.sheets.map(({ rows }) => rows.length) : result);

function changedPart(path: string, change: Partial<ZipPart>): Uint8Array<ArrayBuffer> {
  return zipOf(workbookParts([oneCell]).map((part) => (part.path === path ? { ...part, ...change } : part)));
}

function partsWithExpandedSize(size: number): ZipPart[] {
  const parts = workbookParts([{ xml: "" }]);
  const others = parts.reduce((total, { content }) => total + content.length, 0);
  const xml = sheetXml('<row r="1"><c r="A1"><v>1</v></c></row>');
  return parts.map((part) => (part.content === "" ? { ...part, content: xml.padEnd(size - others) } : part));
}

describe("the kind of a file", () => {
  it.each<[string, Uint8Array<ArrayBuffer>, string, FileProblem]>([
    ["nothing at all", text(""), "pedidos.csv", "empty"],
    ["only separators", text(";;;\r\n;;;\r\n"), "pedidos.csv", "empty"],
    ["a workbook without a filled cell", zipOf(workbookParts([{ xml: sheetXml("") }])), "pedidos.xlsx", "empty"],
    ["a web page saved as .xls", text("\n <html><table><tr><td>Sal</td></tr></table>"), "a.xls", "not-a-spreadsheet"],
    ["a picture named .xlsx", Uint8Array.from(picture), "a.xlsx", "not-a-spreadsheet"],
    [
      "a ZIP that is not a workbook",
      zipOf([{ path: "word/document.xml", content: "<w/>" }]),
      "a.xlsx",
      "not-a-spreadsheet",
    ],
    ["an old .xls", Uint8Array.from(oldExcel), "a.xls", "other-format"],
    ["a workbook with macros", workbook([{ path: "xl/vbaProject.bin", content: "x" }]), "a.xlsm", "other-format"],
    ["an OpenDocument file", zipOf([{ path: "content.xml", content: "<x/>" }]), "a.ods", "other-format"],
  ])("refuses %s", async (_, bytes, name, problem) => {
    expect(problemOf(await read(bytes, name))).toBe(problem);
  });

  it("refuses a binary workbook", async () => {
    const parts = workbookParts([oneCell]).map(({ path, content }) => ({
      path: path.replace("workbook.xml", "workbook.bin"),
      content: String(content).replace("workbook.xml", "workbook.bin"),
    }));
    expect(problemOf(await read(zipOf(parts), "a.xlsb"))).toBe("other-format");
  });

  it("knows a workbook that Excel saved with a password", async () => {
    const bytes = Uint8Array.from(readFileSync(new URL("./fixtures/excel-password.xlsx", import.meta.url)));
    expect(problemOf(await read(bytes, "a.xlsx"))).toBe("password");
  });

  it("judges the content and not the name", async () => {
    expect(rowCounts(await read(text("Produto;Qtd\nSal;5"), "a.xlsx"))).toEqual([2]);
    expect(rowCounts(await read(workbook(), "a.csv"))).toEqual([1]);
  });
});

describe("a damaged or hostile workbook", () => {
  const sheet = "xl/sheets/0.xml";
  const entities = '<!DOCTYPE x [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;">]>';
  const good = workbook();

  it.each<[string, Uint8Array<ArrayBuffer>]>([
    ["a checksum that does not match", changedPart(sheet, { declaredCrc: 1 })],
    ["a part larger than it says", changedPart(sheet, { declaredSize: 10 })],
    ["a part smaller than it says", changedPart(sheet, { declaredSize: 5_000 })],
    [
      "thirty megabytes that say they are four kilobytes",
      changedPart(sheet, { content: " ".repeat(30_000_000), declaredSize: 4_096 }),
    ],
    ["entities that grow when they are read", changedPart(sheet, { content: `${entities}${oneCell.xml}` })],
    ["text that is not UTF-8", changedPart(sheet, { content: Buffer.from(sheetXml(textCell("A1", "pão")), "latin1") })],
    ["a compression method that is not known", changedPart(sheet, { method: 12 })],
    ["a tag that never ends", changedPart(sheet, { content: '<worksheet><sheetData><row r="1' })],
    ["the same part twice", workbook([{ path: sheet, content: oneCell.xml }])],
    ["a sheet that is not in the file", zipOf(workbookParts([oneCell]).filter(({ path }) => path !== sheet))],
    ["only its first half", good.slice(0, good.length / 2)],
  ])("is refused with %s", async (_, bytes) => {
    expect(problemOf(await read(bytes, "a.xlsx"))).toBe("damaged");
  });
});

describe("a file that changed after it was chosen", () => {
  it("is refused, because the browser no longer gives its content", async () => {
    const file = new File(["a;b"], "a.csv");
    vi.spyOn(file, "arrayBuffer").mockRejectedValue(new DOMException("The file could not be read", "NotReadableError"));
    expect(await readSheets(file)).toEqual({ problem: "damaged" });
  });
});

describe("the limits of a file", () => {
  const emptyParts = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ path: `x/${index}`, content: "" }));
  const sheets = (count: number) => zipOf(workbookParts(Array.from({ length: count }, () => oneCell)));
  const lines = (count: number, line = "1") => text(`${line}\n`.repeat(count));
  const fiveCells = "1;2;3;4;5";
  const usedParts = workbookParts([oneCell]).length;

  it.each<[string, Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>, FileProblem]>([
    [
      "the size of the file",
      text(`Sal;"${"x".repeat(MAX_FILE_BYTES - 6)}"`),
      text(`Sal;"${"x".repeat(MAX_FILE_BYTES - 5)}"`),
      "too-large",
    ],
    ["the sheets", sheets(MAX_SHEETS), sheets(MAX_SHEETS + 1), "too-long"],
    [
      "the parts of the ZIP",
      workbook(emptyParts(MAX_ENTRIES - usedParts)),
      workbook(emptyParts(MAX_ENTRIES - usedParts + 1)),
      "too-long",
    ],
    [
      "the expanded parts together",
      zipOf(partsWithExpandedSize(MAX_EXPANDED_BYTES)),
      zipOf(partsWithExpandedSize(MAX_EXPANDED_BYTES + 1)),
      "too-long",
    ],
    ["the rows of a CSV", lines(MAX_ROWS), lines(MAX_ROWS + 1), "too-long"],
    [
      "the filled cells of a CSV",
      lines(MAX_CELLS / 5, fiveCells),
      text(`${`${fiveCells};6\n`}${`${fiveCells}\n`.repeat(MAX_CELLS / 5 - 1)}`),
      "too-long",
    ],
    [
      "the rows of a workbook, all its sheets together",
      zipOf(workbookParts([oneCell, { xml: sheetXml(rowsXml(MAX_ROWS - 1, "<c><v>1</v></c>")) }])),
      zipOf(workbookParts([oneCell, { xml: sheetXml(rowsXml(MAX_ROWS, "<c><v>1</v></c>")) }])),
      "too-long",
    ],
  ])("reads a file at the limit of %s and refuses one above it", async (_, atLimit, above, problem) => {
    expect(problemOf(await read(atLimit, "a"))).toBeNull();
    expect(problemOf(await read(above, "a"))).toBe(problem);
  });

  it("does not count rows and cells without content", async () => {
    const formatted = sheetXml(rowsXml(MAX_ROWS + 5, '<c s="1"/>') + "<row><c><v>7</v></c></row>");
    expect(rowCounts(await read(zipOf(workbookParts([{ xml: formatted }])), "a.xlsx"))).toEqual([1]);
  });

  it("counts the columns up to the last filled one", async () => {
    const numbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
    const csv = (values: number[]) => text(`${values.join(";")};;;`);
    const cells = (values: number[]) => values.map((value) => `<c><v>${value}</v></c>`).join("");
    const xlsx = (values: number[]) =>
      zipOf(workbookParts([{ xml: sheetXml(`<row r="1">${cells(values)}<c s="1"/><c s="1"/></row>`) }]));
    for (const fileWith of [csv, xlsx]) {
      expect(rowCounts(await read(fileWith(numbers(MAX_COLUMNS)), "a"))).toEqual([1]);
      expect(problemOf(await read(fileWith(numbers(MAX_COLUMNS + 1)), "a"))).toBe("too-long");
    }
  });

  it("counts the cells that a merge fills, so that a small file cannot become a huge one", async () => {
    const rowCount = MAX_ROWS - 1;
    const letters = ["B", "C", "D", "E", "F"];
    const first = `<row>${textCell("A1", "1")}${letters.map((letter) => textCell(`${letter}1`, "x".repeat(200))).join("")}</row>`;
    const merges = (used: string[]) =>
      `<mergeCells>${used.map((letter) => `<mergeCell ref="${letter}1:${letter}${rowCount}"/>`).join("")}</mergeCells>`;
    const fileWith = (used: string[]) =>
      zipOf(
        workbookParts([{ xml: sheetXml(first + rowsXml(rowCount - 1, "<c><v>1</v></c>"), { after: merges(used) }) }]),
      );
    expect(fileWith(letters).length).toBeLessThan(60_000);
    expect(rowCounts(await read(fileWith(letters.slice(0, 3)), "a.xlsx"))).toEqual([rowCount]);
    expect(problemOf(await read(fileWith(letters), "a.xlsx"))).toBe("too-long");
  });

  it("keeps a text short when its characters are written out", async () => {
    const written = "\ufdfa".normalize("NFKC");
    const xml = sheetXml(`<row r="1">${textCell("A1", "\ufdfa".repeat(MAX_TEXT_LENGTH))}</row>`);
    for (const bytes of [text("\ufdfa".repeat(MAX_TEXT_LENGTH)), zipOf(workbookParts([{ xml }]))]) {
      const result = await read(bytes, "a");
      const cell = "sheets" in result ? result.sheets[0]?.rows[0]?.cells[0] : undefined;
      expect(cell).toEqual({ kind: "text", text: written.repeat(MAX_TEXT_LENGTH).slice(0, MAX_TEXT_LENGTH) });
    }
  });
});

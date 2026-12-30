import { describe, expect, it } from "vitest";
import { readCsv } from "./csv-reader";
import { MAX_TEXT_LENGTH } from "./limits";
import { readSheets } from "./spreadsheet-reader";

const utf8 = (text: string) => new TextEncoder().encode(text);

function textsOf(bytes: Uint8Array): (string | null)[][] {
  const [sheet] = readCsv(bytes, "");
  return (sheet?.rows ?? []).map(({ cells }) => cells.map((cell) => (cell?.kind === "text" ? cell.text : null)));
}

const windows1252 = (text: string) => Uint8Array.from(Buffer.from(text, "latin1"));
const utf16 = (text: string) => Uint8Array.from(Buffer.from(`\ufeff${text}`, "utf16le"));
const utf8WithMark = (text: string) => utf8(`\ufeff${text}`);

const encodings = [
  ["UTF-8", utf8],
  ["UTF-8 with a mark", utf8WithMark],
  ["UTF-16 with a mark", utf16],
  ["Windows-1252", windows1252],
] as const;
const delimiters = [
  ["semicolons", ";"],
  ["tabs", "\t"],
  ["commas", ","],
] as const;
const encodedFiles = encodings.flatMap(([encoding, encode]) =>
  delimiters.map(([delimiter, mark]) => [encoding, delimiter, encode, mark] as const),
);

describe("readCsv", () => {
  it.each(encodedFiles)("reads %s separated by %s", (_, __, encode, mark) => {
    const lines = ["Cliente;Pão francês", "Relógio de Açúcar;50"].join("\r\n").replaceAll(";", mark);
    expect(textsOf(encode(lines))).toEqual([
      ["Cliente", "Pão francês"],
      ["Relógio de Açúcar", "50"],
    ]);
  });

  it.each([
    ["decimal commas between semicolons", "Sal;1,5\nSugar;2,5", ["Sal", "1,5"]],
    ["one semicolon in a file with commas", "Sal,5,a;b\nSugar,6,\nOil,7,", ["Sal", "5", "a;b"]],
    ["a title without any mark above the table", "Estoque\nSal,5\nSugar,6", ["Estoque"]],
  ])("is not confused by %s", (_, content, firstRow) => {
    expect(textsOf(utf8(content))[0]).toEqual(firstRow);
  });

  it.each([
    ["a delimiter inside quotes", 'a;"b;c";d', [["a", "b;c", "d"]]],
    [
      "a line break inside quotes",
      'a;"b\r\nc"\r\nd;e',
      [
        ["a", "b\r\nc"],
        ["d", "e"],
      ],
    ],
    ["a quote written twice", 'a;"b ""c"""', [["a", 'b "c"']]],
    ["an empty cell in the middle", "a;;c", [["a", null, "c"]]],
    ["a cell with only spaces", "a;  ;c", [["a", null, "c"]]],
    [
      "lines that end as on an old Mac",
      "a;b\rc;d",
      [
        ["a", "b"],
        ["c", "d"],
      ],
    ],
  ])("reads %s", (_, content, rows) => {
    expect(textsOf(utf8(content))).toEqual(rows);
  });

  it("numbers the rows as a spreadsheet program shows them", () => {
    const [sheet] = readCsv(utf8('a;b\n\n"c\nd";e\nf;g'), "");
    expect(sheet?.rows.map(({ number }) => number)).toEqual([1, 3, 4]);
  });

  it("keeps the first characters of a very long text", () => {
    expect(textsOf(utf8("x".repeat(MAX_TEXT_LENGTH + 1)))).toEqual([["x".repeat(MAX_TEXT_LENGTH)]]);
  });

  it("gives the sheet the name of the file, so that a date in it can be read", async () => {
    const result = await readSheets(new File(["a;b"], "estoque_2027-03-10.csv"));
    expect("sheets" in result && result.sheets[0]?.name).toBe("estoque 2027-03-10");
  });

  it.each([
    ["a quote that never closes", 'a;"b', "damaged"],
    ["control characters", "a;b\u0000", "not-a-spreadsheet"],
  ])("refuses %s", async (_, content, problem) => {
    expect(await readSheets(new File([content], "a.csv"))).toEqual({ problem });
  });
});

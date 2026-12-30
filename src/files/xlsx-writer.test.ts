import { describe, expect, it } from "vitest";
import type { SheetColumn, SheetContent } from "@/domain/spreadsheet/sheet";
import { readXlsx } from "./xlsx-reader";
import { writeXlsx } from "./xlsx-writer";
import { openArchive } from "./zip-reader";

const column = (title: string, format: SheetColumn["format"]): SheetColumn => ({ title, format, width: 12 });

async function write(sheets: readonly SheetContent[]) {
  return new Uint8Array(await (await writeXlsx(sheets)).arrayBuffer());
}

const firstSheet = async (bytes: Uint8Array<ArrayBuffer>) => (await readXlsx(bytes))[0];

describe("writeXlsx", () => {
  it.each([
    "=1+1",
    "+55 11",
    "-5",
    "@SUM(A1)",
    '=HYPERLINK("http://example.com")',
    'A & B <b>"c"</b>',
    "  two spaces  ",
    "line\nbreak",
    "Pão 🥖",
  ])("keeps %j as text that is read back equal", async (text) => {
    const bytes = await write([{ name: "A", columns: [column(text, "text")], rows: [[text]] }]);
    const cell = { kind: "text", text };
    expect((await firstSheet(bytes))?.rows.map(({ cells }) => cells)).toEqual([[cell], [cell]]);
    expect(await openArchive(bytes).text("xl/worksheets/sheet1.xml")).not.toMatch(/<f[ >]/);
  });

  it("writes numbers and dates as real values and leaves empty cells out", async () => {
    const columns = [
      column("a", "date"),
      column("b", "whole"),
      column("c", "decimal"),
      column("d", "money"),
      column("e", "text"),
    ];
    const bytes = await write([{ name: "A", columns, rows: [["2027-03-11", 99_999, 12.345, null, "x"]] }]);
    expect((await firstSheet(bytes))?.rows[1]?.cells).toEqual([
      { kind: "date", date: "2027-03-11" },
      { kind: "number", number: 99_999 },
      { kind: "number", number: 12.345 },
      undefined,
      { kind: "text", text: "x" },
    ]);
  });

  it("keeps the order after the column Z", async () => {
    const columns = Array.from({ length: 55 }, (_, index) => column(`title ${index}`, "whole"));
    const bytes = await write([{ name: "A", columns, rows: [columns.map((_, index) => index)] }]);
    const values = (await firstSheet(bytes))?.rows[1]?.cells.map((cell) =>
      cell?.kind === "number" ? cell.number : null,
    );
    expect(values).toEqual(columns.map((_, index) => index));
  });

  it("keeps the names and the order of the sheets and hides only the ones that ask for it", async () => {
    const sheet = { columns: [column("a", "text")], rows: [["b"]] };
    const bytes = await write([
      { ...sheet, name: "Preços & custos" },
      { ...sheet, name: "_exported", isHidden: true },
    ]);
    expect((await readXlsx(bytes)).map(({ name, isHidden }) => [name, isHidden])).toEqual([
      ["Preços & custos", false],
      ["_exported", true],
    ]);
  });
});

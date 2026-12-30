import { EXPORTED_VALUES_SHEET, type Cell, type Sheet, type SheetRow } from "@/domain/spreadsheet/sheet";
import { FileError } from "./file-error";
import { MAX_COLUMNS, MAX_SHEETS } from "./limits";
import { createRowCollector, type RowCollector } from "./row-collector";
import { dateFromSerial, isDateFormat } from "./serial-date";
import { textCell } from "./text-cell";
import { attributesOf, decodeText, xmlTags } from "./xml";
import { openArchive, type Archive } from "./zip-reader";

type SheetRows = Pick<Sheet, "rows" | "hiddenCount">;

const NOTHING_READ: SheetRows = { rows: [], hiddenCount: 0 };

type Lookup = { strings: string[]; dateStyles: boolean[]; startsIn1904: boolean };

type Attributes = ReadonlyMap<string, string>;

type OpenRow = { number: number; isHidden: boolean; cells: (Cell | undefined)[] };

type OpenCell = { column: number; attributes: Attributes; content: string; isFormula: boolean };

export async function readXlsx(bytes: Uint8Array<ArrayBuffer>): Promise<Sheet[]> {
  const archive = openArchive(bytes);
  if (archive.has("content.xml") || archive.has("xl/vbaProject.bin")) throw new FileError("other-format");
  const workbookPath = [...(await relationships(archive, "")).values()].find(
    ({ type }) => type === "officeDocument",
  )?.target;
  if (!workbookPath || !archive.has(workbookPath)) throw new FileError("not-a-spreadsheet");
  if (workbookPath.endsWith(".bin")) throw new FileError("other-format");
  const parts = await relationships(archive, workbookPath);
  const partOf = (wanted: string) => [...parts.values()].find(({ type }) => type === wanted)?.target;

  const declared: { name: string; isHidden: boolean; path: string }[] = [];
  let startsIn1904 = false;
  for (const tag of xmlTags(await archive.text(workbookPath))) {
    if (tag.closing) continue;
    if (tag.name === "workbookPr") startsIn1904 ||= isTrue(attributesOf(tag).get("date1904"));
    if (tag.name !== "sheet") continue;
    const attributes = attributesOf(tag);
    const part = parts.get(attributes.get("id") ?? "");
    if (part?.type !== "worksheet") continue;
    declared.push({
      name: attributes.get("name") ?? "",
      isHidden: (attributes.get("state") ?? "visible") !== "visible",
      path: part.target,
    });
  }
  if (declared.length === 0) throw new FileError("not-a-spreadsheet");
  if (declared.length > MAX_SHEETS) throw new FileError("too-long");

  const strings = await optionalPart(archive, partOf("sharedStrings"), readStrings);
  const dateStyles = await optionalPart(archive, partOf("styles"), readDateStyles);
  const collector = createRowCollector();
  const sheets: Sheet[] = [];
  for (const { name, isHidden, path } of declared) {
    const isRead = !isHidden || name === EXPORTED_VALUES_SHEET;
    const content = isRead
      ? readRows(await archive.text(path), { strings, dateStyles, startsIn1904 }, collector)
      : NOTHING_READ;
    sheets.push({ name, isHidden, ...content });
  }
  return sheets;
}

async function relationships(archive: Archive, owner: string): Promise<Map<string, { type: string; target: string }>> {
  const folder = owner.slice(0, owner.lastIndexOf("/") + 1);
  const path = `${folder}_rels/${owner.slice(folder.length)}.rels`;
  const found = new Map<string, { type: string; target: string }>();
  if (!archive.has(path)) throw new FileError("not-a-spreadsheet");
  for (const tag of xmlTags(await archive.text(path))) {
    if (tag.closing || tag.name !== "Relationship") continue;
    const attributes = attributesOf(tag);
    if (attributes.get("TargetMode") === "External") continue;
    const type = attributes.get("Type") ?? "";
    const target = attributes.get("Target") ?? "";
    found.set(attributes.get("Id") ?? "", {
      type: type.slice(type.lastIndexOf("/") + 1),
      target: target.startsWith("/") ? target.slice(1) : folder + target,
    });
  }
  return found;
}

async function optionalPart<Item>(
  archive: Archive,
  path: string | undefined,
  read: (xml: string) => Item[],
): Promise<Item[]> {
  return path && archive.has(path) ? read(await archive.text(path)) : [];
}

function readStrings(xml: string): string[] {
  const strings: string[] = [];
  let current = "";
  let insidePhonetic = false;
  for (const tag of xmlTags(xml)) {
    if (tag.name === "si") {
      if (tag.closing || tag.empty) strings.push(plainText(current));
      current = "";
    } else if (tag.name === "rPh") insidePhonetic = !tag.closing;
    else if (tag.name === "t" && tag.closing && !insidePhonetic) current += tag.text;
  }
  return strings;
}

function readDateStyles(xml: string): boolean[] {
  const codes = new Map<number, string>();
  const styles: boolean[] = [];
  let insideCellFormats = false;
  for (const tag of xmlTags(xml)) {
    if (tag.name === "cellXfs") insideCellFormats = !tag.closing;
    if (tag.closing) continue;
    if (tag.name === "numFmt") {
      const attributes = attributesOf(tag);
      codes.set(Number(attributes.get("numFmtId")), attributes.get("formatCode") ?? "");
    } else if (tag.name === "xf" && insideCellFormats) {
      const id = Number(attributesOf(tag).get("numFmtId") ?? 0);
      styles.push(isDateFormat(id, codes.get(id)));
    }
  }
  return styles;
}

function readRows(xml: string, lookup: Lookup, collector: RowCollector): SheetRows {
  const hiddenColumns = hiddenColumnsIn(xml);
  const usedHiddenColumns = new Set<number>();
  const rows: SheetRow[] = [];
  let hiddenRowCount = 0;
  let row = openRow(new Map(), 0);
  let cell = openCell(new Map(), 0);
  let insidePhonetic = false;

  function closeCell() {
    const value: Cell | undefined = cellFrom(cell, lookup) ?? (cell.isFormula ? { kind: "unreadable" } : undefined);
    if (!value) return;
    if (cell.column > MAX_COLUMNS) throw new FileError("too-long");
    if (hiddenColumns.has(cell.column)) usedHiddenColumns.add(cell.column);
    else row.cells[cell.column - 1] = value;
  }

  function closeRow() {
    if (!row.isHidden) collector.add(rows, row.number, row.cells);
    else if (row.cells.some((value) => value !== undefined)) hiddenRowCount += 1;
  }

  for (const tag of xmlTags(xml)) {
    const opens = !tag.closing;
    const closes = tag.closing || tag.empty;
    switch (tag.name) {
      case "row":
        if (opens) {
          row = openRow(attributesOf(tag), row.number + 1);
          cell = openCell(new Map(), 0);
        }
        if (closes) closeRow();
        break;
      case "c":
        if (opens) cell = openCell(attributesOf(tag), cell.column + 1);
        if (closes) closeCell();
        break;
      case "f":
        cell.isFormula = true;
        break;
      case "v":
      case "t":
        if (tag.closing && !insidePhonetic) cell.content += tag.text;
        break;
      case "rPh":
        insidePhonetic = opens;
        break;
      case "mergeCell":
        if (opens) fillMerge(rows, collector, attributesOf(tag).get("ref"));
        break;
    }
  }
  return { rows, hiddenCount: hiddenRowCount + usedHiddenColumns.size };
}

function hiddenColumnsIn(xml: string): Set<number> {
  const hidden = new Set<number>();
  for (const tag of xmlTags(xml)) {
    if (tag.name === "sheetData") break;
    if (tag.name !== "col" || tag.closing) continue;
    const attributes = attributesOf(tag);
    if (!isTrue(attributes.get("hidden"))) continue;
    const last = Math.min(Number(attributes.get("max")), MAX_COLUMNS);
    for (let column = Math.max(Number(attributes.get("min")), 1); column <= last; column += 1) hidden.add(column);
  }
  return hidden;
}

function openRow(attributes: Attributes, nextNumber: number): OpenRow {
  return { number: Number(attributes.get("r") ?? nextNumber), isHidden: isTrue(attributes.get("hidden")), cells: [] };
}

function openCell(attributes: Attributes, nextColumn: number): OpenCell {
  return { column: columnOf(attributes.get("r")) ?? nextColumn, attributes, content: "", isFormula: false };
}

function fillMerge(rows: readonly SheetRow[], collector: RowCollector, reference = ""): void {
  const [, column, first, lastColumn, last] = /^([A-Z]{1,3})(\d{1,7}):([A-Z]{1,3})(\d{1,7})$/.exec(reference) ?? [];
  if (!column || column !== lastColumn) return;
  const index = (columnOf(column) ?? 0) - 1;
  const from = rows.findIndex(({ number }) => number === Number(first));
  const cell = rows[from]?.cells[index];
  if (!cell || index >= MAX_COLUMNS) return;
  for (let at = from + 1; at < rows.length; at += 1) {
    const row = rows[at];
    if (!row || row.number > Number(last)) return;
    if (row.cells[index]) continue;
    cell.mergedFrom = Number(first);
    row.cells[index] = cell;
    collector.countCells(1);
  }
}

function cellFrom({ attributes, content }: OpenCell, lookup: Lookup): Cell | undefined {
  const type = attributes.get("t") ?? "n";
  if (type === "s") return textCell(lookup.strings[Number(content)] ?? "");
  if (type === "str" || type === "inlineStr") return textCell(plainText(content));
  if (content === "") return undefined;
  if (type === "d")
    return /^\d{4}-\d{2}-\d{2}/.test(content) ? { kind: "date", date: content.slice(0, 10) } : textCell(content);
  const number = Number(content);
  if (type !== "n" || !Number.isFinite(number)) return { kind: "unreadable" };
  const date = lookup.dateStyles[Number(attributes.get("s") ?? 0)] ? dateFromSerial(number, lookup.startsIn1904) : null;
  return date ? { kind: "date", date } : { kind: "number", number };
}

function plainText(text: string): string {
  return decodeText(text).replaceAll(/_x([0-9a-f]{4})_/gi, (_, code: string) =>
    String.fromCharCode(Number.parseInt(code, 16)),
  );
}

function columnOf(reference: string | undefined): number | null {
  const letters = /^[A-Z]{1,3}/.exec(reference ?? "")?.[0];
  if (!letters) return null;
  return Array.from(letters).reduce((column, letter) => column * 26 + letter.charCodeAt(0) - 64, 0);
}

function isTrue(value: string | undefined): boolean {
  return value === "1" || value === "true" || value === "on";
}

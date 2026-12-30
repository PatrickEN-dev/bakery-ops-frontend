import { EXPORTED_VALUES_SHEET, type Cell, type Sheet, type SheetRow } from "@/domain/spreadsheet/sheet";
import { FileError } from "./file-error";
import { MAX_COLUMNS, MAX_SHEETS, MAX_TEXT_LENGTH } from "./limits";
import { createRowCollector, type RowCollector } from "./row-collector";
import { dateFromSerial, isDateFormat } from "./serial-date";
import { attributesOf, decodeText, xmlTags } from "./xml";
import { openArchive, type Archive } from "./zip-reader";

type SheetRows = Pick<Sheet, "rows" | "hiddenCount">;

const NOTHING_READ: SheetRows = { rows: [], hiddenCount: 0 };

type Lookup = { strings: string[]; dateStyles: boolean[]; startsIn1904: boolean };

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
  const rows: SheetRow[] = [];
  let number = 0;
  let cells: (Cell | undefined)[] = [];
  let column = 0;
  let attributes = new Map<string, string>();
  let content = "";
  let isFormula = false;
  let insidePhonetic = false;
  let hiddenCount = 0;
  let isHiddenRow = false;
  const hiddenColumns = new Set<number>();
  const usedHiddenColumns = new Set<number>();
  for (const tag of xmlTags(xml)) {
    if (tag.name === "col" && !tag.closing) {
      const { first, last, isHidden } = columnRange(attributesOf(tag));
      for (let index = first; isHidden && index <= Math.min(last, MAX_COLUMNS); index += 1) hiddenColumns.add(index);
    } else if (tag.name === "row") {
      if (!tag.closing) {
        const row = attributesOf(tag);
        number = Number(row.get("r") ?? number + 1);
        isHiddenRow = isTrue(row.get("hidden"));
        cells = [];
        column = 0;
      }
      if (!tag.closing && !tag.empty) continue;
      if (!isHiddenRow) collector.add(rows, number, cells);
      else if (cells.some((cell) => cell !== undefined)) hiddenCount += 1;
    } else if (tag.name === "c") {
      if (!tag.closing) {
        attributes = attributesOf(tag);
        column = columnOf(attributes.get("r")) ?? column + 1;
        content = "";
        isFormula = false;
      }
      if ((tag.closing || tag.empty) && column <= MAX_COLUMNS) {
        const cell = cellFrom(attributes, content, lookup) ?? (isFormula ? { kind: "unreadable" as const } : undefined);
        if (cell && hiddenColumns.has(column)) usedHiddenColumns.add(column);
        else if (cell) cells[column - 1] = cell;
      }
    } else if (tag.name === "f") isFormula = true;
    else if (tag.name === "rPh") insidePhonetic = !tag.closing;
    else if (tag.name === "mergeCell" && !tag.closing) fillMerge(rows, attributesOf(tag).get("ref"));
    else if (tag.closing && !insidePhonetic && (tag.name === "v" || tag.name === "t")) content += tag.text;
  }
  return { rows, hiddenCount: hiddenCount + usedHiddenColumns.size };
}

function columnRange(attributes: ReadonlyMap<string, string>) {
  return {
    first: Number(attributes.get("min")),
    last: Number(attributes.get("max")),
    isHidden: isTrue(attributes.get("hidden")),
  };
}

function fillMerge(rows: readonly SheetRow[], reference = ""): void {
  const [, column, first, lastColumn, last] = /^([A-Z]{1,3})(\d{1,7}):([A-Z]{1,3})(\d{1,7})$/.exec(reference) ?? [];
  if (!column || column !== lastColumn) return;
  const index = (columnOf(column) ?? 0) - 1;
  const from = rows.findIndex(({ number }) => number === Number(first));
  const cell = rows[from]?.cells[index];
  if (!cell || index >= MAX_COLUMNS) return;
  for (let at = from + 1; at < rows.length; at += 1) {
    const row = rows[at];
    if (!row || row.number > Number(last)) return;
    row.cells[index] ??= cell;
  }
}

function cellFrom(attributes: Map<string, string>, content: string, lookup: Lookup): Cell | undefined {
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

function textCell(text: string): Cell | undefined {
  return text === "" ? undefined : { kind: "text", text: text.slice(0, MAX_TEXT_LENGTH) };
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

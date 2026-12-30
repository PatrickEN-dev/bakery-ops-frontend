import { crc32, deflateRawSync } from "node:zlib";

export type ZipPart = {
  path: string;
  content: string | Uint8Array;
  method?: number;
  declaredSize?: number;
  declaredCrc?: number;
};

export type SheetPart = { xml: string; name?: string; state?: string };

const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const STORED = 0;
const DEFLATED = 8;

export function zipOf(parts: readonly ZipPart[]): Uint8Array<ArrayBuffer> {
  const locals: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const { path, content, method = DEFLATED, declaredSize, declaredCrc } of parts) {
    const name = Buffer.from(path);
    const bytes = Buffer.from(content);
    const packed = method === STORED ? bytes : deflateRawSync(bytes);
    const crc = declaredCrc ?? crc32(bytes);
    const size = declaredSize ?? bytes.length;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(size, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, name, packed);
    directory.push(entry, name);
    offset += local.length + name.length + packed.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(parts.length, 8);
  end.writeUInt16LE(parts.length, 10);
  end.writeUInt32LE(
    directory.reduce((total, { length }) => total + length, 0),
    12,
  );
  end.writeUInt32LE(offset, 16);
  return Uint8Array.from(Buffer.concat([...locals, ...directory, end]));
}

export function workbookParts(
  sheets: readonly SheetPart[],
  { strings, styles }: { strings?: string; styles?: string } = {},
): ZipPart[] {
  const optional = [
    { type: "sharedStrings", path: "sharedStrings.xml", content: strings },
    { type: "styles", path: "styles.xml", content: styles },
  ].flatMap(({ type, path, content }) => (content === undefined ? [] : [{ type, path, content }]));
  const declared = sheets.map(
    ({ name, state }, index) =>
      `<sheet name="${name ?? `Sheet${index + 1}`}"${state ? ` state="${state}"` : ""} sheetId="${index + 1}" r:id="r${index}"/>`,
  );
  const targets = [
    ...sheets.map((_, index) => relationship(`r${index}`, "worksheet", `sheets/${index}.xml`)),
    ...optional.map(({ type, path }) => relationship(type, type, path)),
  ];
  return [
    { path: "_rels/.rels", content: relationships([relationship("a", "officeDocument", "xl/workbook.xml")]) },
    {
      path: "xl/workbook.xml",
      content: `<workbook xmlns="${MAIN}" xmlns:r="${RELATIONSHIPS}"><sheets>${declared.join("")}</sheets></workbook>`,
    },
    { path: "xl/_rels/workbook.xml.rels", content: relationships(targets) },
    ...optional.map(({ path, content }) => ({ path: `xl/${path}`, content })),
    ...sheets.map(({ xml }, index) => ({ path: `xl/sheets/${index}.xml`, content: xml })),
  ];
}

export function sheetXml(rows: string, { before = "", after = "" } = {}): string {
  return `<worksheet xmlns="${MAIN}">${before}<sheetData>${rows}</sheetData>${after}</worksheet>`;
}

export function textCell(reference: string, text: string): string {
  return `<c r="${reference}" t="inlineStr"><is><t>${text}</t></is></c>`;
}

export function rowsXml(count: number, cells: string): string {
  return `<row>${cells}</row>`.repeat(count);
}

function relationship(id: string, type: string, target: string): string {
  return `<Relationship Id="${id}" Type="${RELATIONSHIPS}/${type}" Target="${target}"/>`;
}

function relationships(items: readonly string[]): string {
  return `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.join("")}</Relationships>`;
}

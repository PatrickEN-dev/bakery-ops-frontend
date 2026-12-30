import { serialFromDate } from "./serial-date";
import { writeArchive } from "./zip-writer";

import type { ColumnFormat, SheetContent, SheetValue } from "@/domain/spreadsheet/sheet";

const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const SHEET_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";
const FORMATS: readonly ColumnFormat[] = ["text", "whole", "decimal", "money", "date"];
const FORMAT_IDS = { text: 49, whole: 3, decimal: 165, money: 164, date: 14 } as const;
const HEADER_STYLE = 1;

export function writeXlsx(sheets: readonly SheetContent[]): Promise<Blob> {
  const files = new Map([
    ["[Content_Types].xml", contentTypes(sheets.length)],
    ["_rels/.rels", relationshipFile([["officeDocument", "xl/workbook.xml"]])],
    ["xl/workbook.xml", workbook(sheets)],
    [
      "xl/_rels/workbook.xml.rels",
      relationshipFile([
        ...sheets.map((_, index) => ["worksheet", `worksheets/sheet${index + 1}.xml`] as const),
        ["styles", "styles.xml"],
      ]),
    ],
    ["xl/styles.xml", styles()],
  ]);
  for (const [index, sheet] of sheets.entries()) files.set(`xl/worksheets/sheet${index + 1}.xml`, worksheet(sheet));
  return writeArchive(files);
}

function contentTypes(sheetCount: number): string {
  const sheets = Array.from(
    { length: sheetCount },
    (_, index) =>
      `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="${SHEET_TYPE}.worksheet+xml"/>`,
  );
  return `${HEADER}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${SHEET_TYPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${SHEET_TYPE}.styles+xml"/>${sheets.join("")}</Types>`;
}

function relationshipFile(targets: readonly (readonly [string, string])[]): string {
  const items = targets.map(
    ([type, target], index) =>
      `<Relationship Id="rId${index + 1}" Type="${RELATIONSHIPS}/${type}" Target="${target}"/>`,
  );
  return `${HEADER}<Relationships xmlns="${PACKAGE}/relationships">${items.join("")}</Relationships>`;
}

function workbook(sheets: readonly SheetContent[]): string {
  const items = sheets.map(
    ({ name, isHidden }, index) =>
      `<sheet name="${escapeXml(name)}"${isHidden ? ' state="hidden"' : ""} sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
  );
  return `${HEADER}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONSHIPS}"><sheets>${items.join("")}</sheets></workbook>`;
}

function styles(): string {
  const formats = FORMATS.map(
    (format) =>
      `<xf numFmtId="${FORMAT_IDS[format]}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`,
  );
  return `${HEADER}<styleSheet xmlns="${MAIN}"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\\ #,##0.00"/><numFmt numFmtId="165" formatCode="#,##0.0##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3EFE6"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${FORMATS.length + 2}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>${formats.join("")}</cellXfs></styleSheet>`;
}

function worksheet({ columns, rows }: SheetContent): string {
  const lastColumn = columnName(columns.length);
  const widths = columns.map(
    ({ width, format }, index) =>
      `<col min="${index + 1}" max="${index + 1}" width="${width}" style="${styleOf(format)}" customWidth="1"/>`,
  );
  const line = (number: number, cells: string[]) => `<row r="${number}">${cells.join("")}</row>`;
  const titles = columns.map(({ title }, index) => textCell(`${columnName(index + 1)}1`, title, HEADER_STYLE));
  const lines = rows.map((row, at) =>
    line(
      at + 2,
      columns.map(({ format }, index) => valueCell(`${columnName(index + 1)}${at + 2}`, row[index] ?? null, format)),
    ),
  );
  return `${HEADER}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.join("")}</cols><sheetData>${line(1, titles)}${lines.join("")}</sheetData><autoFilter ref="A1:${lastColumn}${rows.length + 1}"/></worksheet>`;
}

function valueCell(reference: string, value: SheetValue, format: ColumnFormat): string {
  const style = styleOf(format);
  if (value === null) return "";
  if (typeof value === "string" && format !== "date") return textCell(reference, value, style);
  return `<c r="${reference}" s="${style}"><v>${typeof value === "string" ? serialFromDate(value) : value}</v></c>`;
}

function textCell(reference: string, text: string, style: number): string {
  return `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
}

function styleOf(format: ColumnFormat): number {
  return FORMATS.indexOf(format) + HEADER_STYLE + 1;
}

function columnName(column: number): string {
  const rest = Math.floor((column - 1) / 26);
  return (rest > 0 ? columnName(rest) : "") + String.fromCharCode(65 + ((column - 1) % 26));
}

function escapeXml(text: string): string {
  return text
    .toWellFormed()
    .replaceAll(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

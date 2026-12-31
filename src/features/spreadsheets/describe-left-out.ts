import type { Catalog } from "@/domain/catalog";
import type { LeftOut } from "@/domain/spreadsheet/reading";
import type { WrittenValue } from "@/domain/spreadsheet/sheet";
import type { Localization } from "@/i18n/localization";
import { describeTarget, describeValue } from "./describe-change";
import { fileText } from "./file-text";

const ROWS_SHOWN = 10;
const DETAILS_SHOWN = 5;

export function describeLeftOut(localization: Localization, catalog: Catalog, group: readonly LeftOut[]): string[] {
  const text = localization.messages.spreadsheets;

  function firstOf(items: readonly (string | number)[], count: number, separator: string): string {
    const shown = items.slice(0, count).join(separator);
    return items.length > count ? `${shown} ${text.andMore(items.length - count)}` : shown;
  }

  function detailOf(leftOut: LeftOut): string {
    if ("detail" in leftOut) return describeWritten(localization, leftOut.detail);
    const { target, value } = leftOut;
    return text.itemValue(
      describeTarget(localization, catalog, target),
      describeValue(localization, target.kind, value),
    );
  }

  return [...Map.groupBy(group, ({ sheetName }) => sheetName)].map(([sheetName, ofSheet]) => {
    const rows = [...new Set(ofSheet.map(({ row }) => row))];
    const distinct = new Set(ofSheet.map(detailOf));
    distinct.delete("");
    const place = `${text.sheetName(fileText(sheetName))}, ${text.rows(rows.length, firstOf(rows, ROWS_SHOWN, ", "))}`;
    const details = firstOf([...distinct], DETAILS_SHOWN, "; ");
    return details === "" ? place : `${place}: ${details}`;
  });
}

function describeWritten({ format }: Localization, written: WrittenValue): string {
  if (typeof written === "number") return format.plainNumber(written);
  if (typeof written === "object") return format.numericDate(written.date);
  return written === "" ? "" : fileText(written);
}

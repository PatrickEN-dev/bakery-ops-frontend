import type { Catalog } from "@/domain/catalog";
import { targetKey } from "@/domain/data-change";
import type { LeftOut } from "@/domain/spreadsheet/reading";
import type { Localization } from "@/i18n/localization";
import { describeTarget, describeValue } from "./describe-change";
import { fileText } from "./file-text";

const ROWS_SHOWN = 10;
const DETAILS_SHOWN = 5;

export function describeLeftOut(localization: Localization, catalog: Catalog, group: readonly LeftOut[]): string[] {
  const text = localization.messages.spreadsheets;

  function firstOf<Item>(
    items: readonly Item[],
    count: number,
    separator: string,
    describe: (item: Item) => string,
  ): string {
    const shown = items.slice(0, count).map(describe).join(separator);
    return items.length > count ? `${shown} ${text.andMore(items.length - count)}` : shown;
  }

  function detailOf(leftOut: LeftOut): string {
    if ("detail" in leftOut) return fileText(leftOut.detail);
    const { target, value } = leftOut;
    return text.itemValue(
      describeTarget(localization, catalog, target),
      describeValue(localization, target.kind, value),
    );
  }

  return [...Map.groupBy(group, ({ sheetName }) => sheetName)].map(([sheetName, ofSheet]) => {
    const rows = [...new Set(ofSheet.map(({ row }) => row))];
    const distinct = new Map(ofSheet.map((leftOut) => [detailKey(leftOut), leftOut]));
    distinct.delete("");
    const place = `${text.sheetName(fileText(sheetName))}, ${text.rows(rows.length, firstOf(rows, ROWS_SHOWN, ", ", String))}`;
    const details = firstOf([...distinct.values()], DETAILS_SHOWN, "; ", detailOf);
    return details === "" ? place : `${place}: ${details}`;
  });
}

function detailKey(leftOut: LeftOut): string {
  return "detail" in leftOut ? leftOut.detail : `${targetKey(leftOut.target)}=${leftOut.value}`;
}

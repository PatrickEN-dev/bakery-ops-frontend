import type { ImportPlan, TableReport } from "@/domain/spreadsheet/import-plan";
import type { Localization } from "@/i18n/localization";
import { fileText } from "./file-text";

const COLUMNS_SHOWN = 8;

type NotUsedReason = keyof Localization["messages"]["spreadsheets"]["notUsedBecause"];

export function describeNotUsed(
  { messages, format }: Localization,
  { tables, hiddenCount }: Pick<ImportPlan, "tables" | "hiddenCount">,
): string[] {
  const text = messages.spreadsheets;
  const quoted = (sheetName: string) => text.sheetName(fileText(sheetName));
  const columns = tables.flatMap((table) => {
    if (table.status !== "recognized" || table.unusedColumns.length === 0) return [];
    const shown = table.unusedColumns
      .slice(0, COLUMNS_SHOWN)
      .map(({ title, letters }) => (title === "" ? text.untitledColumn(letters) : fileText(title)))
      .join(", ");
    const otherCount = table.unusedColumns.length - COLUMNS_SHOWN;
    return text.columnsNotUsed(
      quoted(table.sheetName),
      otherCount > 0 ? `${shown} ${text.andMore(otherCount)}` : shown,
    );
  });
  const sheets = [...Map.groupBy(tables, reasonNotUsed)].flatMap(([reason, group]) => {
    if (reason === null) return [];
    const names = [...new Set(group.map(({ sheetName }) => sheetName))];
    return text.notUsed(format.list(names.map(quoted)), names.length, text.notUsedBecause[reason]);
  });
  return [...new Set([...columns, ...sheets, ...(hiddenCount > 0 ? [text.hiddenParts(hiddenCount)] : [])])];
}

function reasonNotUsed(table: TableReport): NotUsedReason | null {
  switch (table.status) {
    case "recognized":
    case "unsure":
      return null;
    case "export-only":
      return table.kind;
    case "incomplete":
      return table.missing;
    default:
      return table.status;
  }
}

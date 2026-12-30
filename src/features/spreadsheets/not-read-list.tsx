import type { ImportPlan, TableReport } from "@/domain/spreadsheet/import-plan";
import type { Localization } from "@/i18n/localization";
import { useLocalization } from "@/i18n/localization-provider";
import { fileText } from "./file-text";
import { useFirstItems } from "./use-first-items";

const COLUMNS_SHOWN = 8;

export function NotReadList({ plan: { tables, unchangedCount, changes, hiddenCount } }: { plan: ImportPlan }) {
  const localization = useLocalization();
  const text = localization.messages.spreadsheets;
  const hasOneSheet = new Set(tables.map(({ sheetName }) => sheetName)).size === 1;
  const isAllUnrelated = tables.every(({ status }) => status === "unrelated");
  const reasons = Map.groupBy(isAllUnrelated ? [] : tables, (table) => reasonNotRead(localization, table));
  const notes = [
    unchangedCount > 0 && changes.length > 0 && text.unchanged(unchangedCount),
    hiddenCount > 0 && text.notRead.hiddenParts(hiddenCount),
    ...[...reasons].map(([reason, group]) => {
      const names = [...new Set(group.map(({ sheetName }) => fileText(sheetName)))];
      return reason !== null && (hasOneSheet ? reason : `${localization.format.list(names)}: ${reason}`);
    }),
  ].filter((note) => note !== false);
  const { shown, showAll } = useFirstItems(notes);
  if (notes.length === 0) return null;
  return (
    <div>
      <ul className="grid gap-1 px-1 text-soft sheet:px-0">
        {shown.map((note) => (
          <li key={note} className="first-letter:uppercase">
            {note}
          </li>
        ))}
      </ul>
      {showAll}
    </div>
  );
}

function reasonNotRead({ messages, format }: Localization, table: TableReport): string | null {
  const { notRead } = messages.spreadsheets;
  switch (table.status) {
    case "recognised": {
      const columns = table.unusedColumns.slice(0, COLUMNS_SHOWN).map(fileText);
      return columns.length > 0 ? notRead.columns(format.list(columns)) : null;
    }
    case "unsure":
      return null;
    case "export-only":
      return notRead[table.kind];
    case "incomplete":
      return notRead[table.missing];
    default:
      return notRead[table.status];
  }
}

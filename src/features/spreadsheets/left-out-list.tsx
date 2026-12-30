import { ChevronDown } from "lucide-react";
import { useId } from "react";
import type { LeftOut } from "@/domain/spreadsheet/reading";
import { useLocalization } from "@/i18n/localization-provider";
import { fileText } from "./file-text";
import { useFirstItems } from "./use-first-items";

const ROWS_SHOWN = 10;
const TEXTS_SHOWN = 5;

export function LeftOutList({ leftOut }: { leftOut: LeftOut[] }) {
  const { messages, format } = useLocalization();
  const text = messages.spreadsheets;
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="mb-2 px-1 text-section font-semibold sheet:px-0">
        {text.leftOut}
      </h3>
      <div className="divide-y divide-line-soft rounded-panel bg-white">
        {[...Map.groupBy(leftOut, ({ reason }) => reason)].map(([reason, rows]) => (
          <details key={reason} className="group">
            <summary className="flex min-h-13 items-center gap-3 px-4 py-2 font-medium -outline-offset-2 hover:bg-tint sheet:px-5">
              <span className="flex-1">{text.reasons[reason]}</span>
              <b>{format.units(rows.length)}</b>
              <ChevronDown aria-hidden="true" className="size-4 text-soft transition-transform group-open:rotate-180" />
            </summary>
            <RowsBySheet rows={rows} />
          </details>
        ))}
      </div>
    </section>
  );
}

function RowsBySheet({ rows }: { rows: LeftOut[] }) {
  const { messages } = useLocalization();
  const text = messages.spreadsheets;
  const { shown, showAll } = useFirstItems([...Map.groupBy(rows, ({ sheetName }) => sheetName)]);
  return (
    <>
      <ul className="grid gap-1 px-4 pb-4 text-soft sheet:px-5">
        {shown.map(([sheetName, group]) => {
          const numbers = [...new Set(group.map(({ row }) => row))];
          const details = [...new Set(group.map(({ detail }) => detail))].filter((detail) => detail !== "");
          return (
            <li key={sheetName}>
              {fileText(sheetName)}, {text.rows(numbers.length, firstOf(numbers.map(String), ROWS_SHOWN))}
              {details.length > 0 && `: ${firstOf(details.map(fileText), TEXTS_SHOWN)}`}
            </li>
          );
        })}
      </ul>
      {showAll}
    </>
  );
}

function firstOf(texts: string[], count: number): string {
  return texts.slice(0, count).join(", ") + (texts.length > count ? "…" : "");
}

import { ArrowRight } from "lucide-react";
import { useId } from "react";
import type { Catalog } from "@/domain/catalog";
import { targetKey, type DataKind } from "@/domain/data-change";
import { isNewValue, type PreviewChange } from "@/domain/spreadsheet/import-plan";
import { useLocalization } from "@/i18n/localization-provider";
import { describeTarget, describeValue } from "./describe-change";
import { fileText } from "./file-text";
import { useFirstItems } from "./use-first-items";

type ChangeListProps = { kind: DataKind; changes: PreviewChange[]; catalog: Catalog };

export function ChangeList({ kind, changes, catalog }: ChangeListProps) {
  const localization = useLocalization();
  const text = localization.messages.spreadsheets;
  const titleId = useId();
  const { shown, showAll } = useFirstItems(changes);
  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="mb-2 px-1 text-section font-semibold sheet:px-0">
        {text.workbook.sheets[kind]}
      </h3>
      <ul className="divide-y divide-line-soft rounded-panel bg-white px-4 sheet:px-5">
        {shown.map((change) => {
          const { target, shownFrom, to, otherName } = change;
          const before = isNewValue(change) ? text.newValue : describeValue(localization, kind, shownFrom);
          const after = describeValue(localization, kind, to);
          return (
            <li key={targetKey(target)} className="flex min-h-13 flex-wrap items-center gap-x-4 py-2">
              <span className="min-w-0 flex-1 basis-28">
                <span className="font-medium">{describeTarget(localization, catalog, target)}</span>
                {otherName && <span className="block text-note text-soft">{text.inFile(fileText(otherName))}</span>}
              </span>
              <span className="sr-only">{text.changeOf(before, after)}</span>
              <span aria-hidden="true" className="ml-auto flex items-center gap-2 whitespace-nowrap">
                <span className="text-soft">{before}</span>
                <ArrowRight className="size-4 text-soft" />
                <b className="min-w-14 text-right">{after}</b>
              </span>
            </li>
          );
        })}
      </ul>
      {showAll}
    </section>
  );
}

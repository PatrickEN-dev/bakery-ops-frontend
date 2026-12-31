import { ArrowRight } from "lucide-react";
import { RowList } from "@/components/row-list";
import type { Catalog } from "@/domain/catalog";
import { targetKey, type DataKind } from "@/domain/data-change";
import { isNewValue, type PreviewChange } from "@/domain/spreadsheet/import-plan";
import { useLocalization } from "@/i18n/localization-provider";
import { describeTarget, describeValue } from "./describe-change";
import { fileText } from "./file-text";
import { LongList } from "./long-list";
import { TitledSection } from "./titled-section";

type ChangeListProps = { kind: DataKind; changes: PreviewChange[]; catalog: Catalog };

export function ChangeList({ kind, changes, catalog }: ChangeListProps) {
  const localization = useLocalization();
  const text = localization.messages.spreadsheets;
  return (
    <TitledSection title={text.workbook.sheets[kind]}>
      <LongList items={changes}>
        {(shown) => (
          <RowList className="*:px-4 sheet:*:px-5">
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
          </RowList>
        )}
      </LongList>
    </TitledSection>
  );
}

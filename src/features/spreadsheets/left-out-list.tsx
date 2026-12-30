import { ChevronDown } from "lucide-react";
import type { Catalog } from "@/domain/catalog";
import type { LeftOut } from "@/domain/spreadsheet/reading";
import { useLocalization } from "@/i18n/localization-provider";
import { describeLeftOut } from "./describe-left-out";
import { LongList } from "./long-list";
import { TitledSection } from "./titled-section";

type LeftOutListProps = { leftOut: LeftOut[]; unanswered?: string[]; catalog: Catalog };

export function LeftOutList({ leftOut, unanswered = [], catalog }: LeftOutListProps) {
  const localization = useLocalization();
  const text = localization.messages.spreadsheets;
  if (leftOut.length === 0 && unanswered.length === 0) return null;
  return (
    <TitledSection title={text.leftOut}>
      <div className="divide-y divide-line-soft rounded-panel bg-white">
        {unanswered.length > 0 && (
          <Reason title={text.unansweredQuestions} count={unanswered.length} lines={unanswered} />
        )}
        {[...Map.groupBy(leftOut, ({ reason }) => reason)].map(([reason, group]) => (
          <Reason
            key={reason}
            title={text.reasons[reason]}
            count={group.length}
            lines={describeLeftOut(localization, catalog, group)}
          />
        ))}
      </div>
    </TitledSection>
  );
}

function Reason({ title, count, lines }: { title: string; count: number; lines: string[] }) {
  const { format } = useLocalization();
  return (
    <details className="group">
      <summary className="flex min-h-13 items-center gap-3 px-4 py-2 font-medium -outline-offset-2 hover:bg-tint sheet:px-5">
        <span className="flex-1">{title}</span>
        <b>{format.units(count)}</b>
        <ChevronDown aria-hidden="true" className="size-4 text-soft transition-transform group-open:rotate-180" />
      </summary>
      <LongList items={lines}>
        {(shown) => (
          <ul className="grid gap-1 px-4 pb-4 text-soft sheet:px-5">
            {shown.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </LongList>
    </details>
  );
}

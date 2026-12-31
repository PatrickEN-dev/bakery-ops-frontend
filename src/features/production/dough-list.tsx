import { useId } from "react";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Product } from "@/domain/catalog";
import { doughRecordOf } from "@/domain/dough";
import type { PlannedDough } from "@/domain/dough-plan";
import type { DoughRecord } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";
import { describeMadeDough, describePlannedDough } from "./describe-dough";
import { panelItems } from "./panel-items";

type DoughListProps = {
  doughs: PlannedDough[];
  records: DoughRecord[];
  product: Product;
  pieceWeight: string;
  canWrite: boolean;
};

export function DoughList({ doughs, records, product, pieceWeight, canWrite }: DoughListProps) {
  const localization = useLocalization();
  const { messages } = localization;
  const { triggerFor } = usePanel();
  const id = useId();
  return (
    <ul className="item-cards mt-3">
      {doughs.map((dough) => {
        const record = doughRecordOf(records, dough);
        const { name, fills } = describePlannedDough(localization, dough);
        const nameId = `${id}-${dough.number}`;
        return (
          <li key={dough.number} className="flex min-h-14 items-center justify-between gap-4 px-3.5 py-1.5">
            <div className="max-w-2/3 wrap-break-word">
              <p id={nameId} className="font-medium">
                {name}
              </p>
              <p className="text-note text-soft">{fills}</p>
              {record &&
                describeMadeDough(localization, record, product, pieceWeight).map(({ text, isRight }) => (
                  <p key={text} className={isRight ? "text-note text-soft" : "text-note font-medium text-alert"}>
                    {text}
                  </p>
                ))}
            </div>
            {canWrite && (
              <Button
                variant="quiet"
                aria-describedby={nameId}
                {...triggerFor(panelItems.madeDough(dough))}
                className="shrink-0 whitespace-nowrap"
              >
                {record ? messages.production.reopen : messages.doughRoom.doughs.isReady}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

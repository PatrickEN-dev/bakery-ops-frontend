import { useId } from "react";
import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import type { OvenStop } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

export function PastStops({ stops }: { stops: OvenStop[] }) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.stop;
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="mb-2 px-1 text-section font-semibold sheet:px-0">
        {text.list}
      </h3>
      <RowList>
        {stops.map(({ id, cause, startedAt, minutes }) => (
          <li key={id}>
            <ItemRow
              item={panelItems.pastStop(id)}
              action="change"
              className="flex min-h-13 items-center gap-3 py-2 sheet:min-h-15"
            >
              <span className="font-semibold">{format.timeOf(startedAt)} </span>
              <span className="min-w-0 flex-1">{text.causes[cause]} </span>
              <span className="whitespace-nowrap">{format.duration(minutes ?? 0)}</span>
            </ItemRow>
          </li>
        ))}
      </RowList>
    </section>
  );
}

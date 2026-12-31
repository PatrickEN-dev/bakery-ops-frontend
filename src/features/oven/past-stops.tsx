import { useId } from "react";
import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import type { NightStop } from "@/domain/night-floor";
import type { Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { describeStopPlace } from "./describe-stop";
import { panelItems } from "./panel-items";

export function PastStops({ stops, plant }: { stops: NightStop[]; plant: Plant }) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.stop;
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="mb-2 px-1 text-section font-semibold sheet:px-0">
        {text.list}
      </h3>
      <RowList>
        {stops.map((stop) => (
          <li key={stop.id}>
            <ItemRow
              item={panelItems.pastStop(stop.id)}
              action="change"
              className="flex min-h-13 items-center gap-3 py-2 sheet:min-h-15"
            >
              <span className="font-semibold whitespace-nowrap">{format.timeOf(stop.startedAt)} </span>
              <span className="min-w-0 flex-1">
                {messages.ovenFloor.stop.row(
                  describeStopPlace(localization, stop, plant),
                  text.causes[stop.cause],
                )}{" "}
              </span>
              <span className="whitespace-nowrap">{format.duration(stop.minutes ?? 0)}</span>
            </ItemRow>
          </li>
        ))}
      </RowList>
    </section>
  );
}

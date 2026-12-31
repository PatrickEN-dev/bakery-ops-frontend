import { ActionCard } from "@/components/action-card";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import type { NightStop } from "@/domain/night-floor";
import type { Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { describeStopPlace, describeStopReason } from "./describe-stop";
import { panelItems } from "./panel-items";

type StopCardProps = { stops: NightStop[]; plant: Plant };

export function StopCard({ stops, plant }: StopCardProps) {
  const localization = useLocalization();
  const [first, ...others] = stops;
  if (!first) return null;
  if (others.length === 0) {
    const place = describeStopPlace(localization, first, plant);
    return (
      <ActionCard title={place} description={describeStopReason(localization, first)}>
        <BackButton stop={first} place={place} />
      </ActionCard>
    );
  }
  return (
    <ActionCard title={localization.messages.ovenFloor.stop.now}>
      <ul className="grid w-full gap-4">
        {stops.map((stop) => {
          const place = describeStopPlace(localization, stop, plant);
          return (
            <li key={stop.id} className="flex items-center justify-between gap-4">
              <span className="max-w-2/3 wrap-break-word">
                <span className="block font-medium">{place} </span>
                <span className="block text-note text-on-action">{describeStopReason(localization, stop)}</span>
              </span>
              <BackButton stop={stop} place={place} />
            </li>
          );
        })}
      </ul>
    </ActionCard>
  );
}

function BackButton({ stop, place }: { stop: NightStop; place: string }) {
  const { messages } = useLocalization();
  const { triggerFor } = usePanel();
  return (
    <Button variant="onAction" {...triggerFor(panelItems.pastStop(stop.id))}>
      {messages.ovenFloor.stop.isBack}
      <span className="sr-only">: {place}</span>
    </Button>
  );
}

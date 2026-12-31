import { RoomChart } from "@/components/charts/room-chart";
import { ROOMS } from "@/domain/night-floor";
import type { PastNight } from "@/domain/past-night";
import { useLocalization } from "@/i18n/localization-provider";
import { describeTime, describeWrongReadings } from "./describe-night";
import { FactList } from "./fact-list";
import { FoldedSection } from "./folded-section";

export function NightRooms({ night }: { night: PastNight }) {
  const localization = useLocalization();
  const text = localization.messages.nightHistory;
  return ROOMS.map((room) => {
    const readings = night.floor.rooms.filter((reading) => reading.room === room);
    const wrong = describeWrongReadings(localization, night, readings);
    if (readings.length === 0) return null;
    return (
      <FoldedSection key={room} title={text.roomReadings(room, readings.length, wrong.length)}>
        <div className="item-card px-3.5 pt-5 pb-2.5">
          <RoomChart readings={readings} timeOf={(at) => describeTime(localization, night.run.productionDate, at)} />
        </div>
        {wrong.length > 0 && (
          <div className="mt-1.5">
            <FactList facts={wrong} />
          </div>
        )}
      </FoldedSection>
    );
  });
}

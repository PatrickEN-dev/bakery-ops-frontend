import { useId } from "react";
import { RoomChart } from "@/components/charts/room-chart";
import { cn } from "@/components/cn";
import { isRoomRight, type Room, type RoomReading } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";

type RoomReadingsProps = { room: Room; readings: RoomReading[] };

export function RoomReadings({ room, readings }: RoomReadingsProps) {
  const { messages, format } = useLocalization();
  const text = messages.ovenFloor.rooms;
  const headingId = useId();
  if (readings.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="mt-6">
      <h3 id={headingId} className="font-semibold">
        {text.tonight(text.names[room])}
      </h3>
      {readings.length > 1 && (
        <div className="item-card mt-2 px-3.5 pt-5 pb-2.5">
          <RoomChart readings={readings} timeOf={format.timeOf} />
        </div>
      )}
      <ul className="item-cards mt-2 *:px-3.5">
        {readings
          .map((reading, index) => (
            <li
              key={index}
              className={cn(
                "flex min-h-10 items-center justify-between gap-4",
                !isRoomRight(reading) && "font-semibold text-alert",
              )}
            >
              {format.timeOf(reading.at)}
              <span className="font-medium">{format.celsius(reading.celsius)}</span>
            </li>
          ))
          .toReversed()}
      </ul>
    </section>
  );
}

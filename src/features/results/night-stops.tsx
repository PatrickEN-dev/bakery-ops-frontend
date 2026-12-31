import { STOP_AREAS } from "@/domain/night-floor";
import { stopsByCause } from "@/domain/night-results";
import type { PastNight } from "@/domain/past-night";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { LOSS_COLORS } from "./loss-colors";

export function NightStops({ nights }: { nights: PastNight[] }) {
  const { messages, format } = useLocalization();
  const text = messages.nightScores;
  const { times, duration } = messages.closedNights;
  const { causes: names } = messages.shopFloor.stop;
  const stopped = nights.filter(({ floor }) => stopsByCause(floor.stops).length > 0);
  const stops = stopped.flatMap(({ floor }) => floor.stops);
  const areas = STOP_AREAS.map((area) => ({ area, causes: stopsByCause(stops.filter((stop) => stop.area === area)) }))
    .map(({ area, causes }) => ({ area, causes, minutes: causes.reduce((total, { minutes }) => total + minutes, 0) }))
    .filter(({ minutes }) => minutes > 0);
  const rows = areas.flatMap(({ area, causes }) =>
    causes.map((own) => ({
      ...own,
      id: `${area}-${own.cause}`,
      area,
      name: areas.length > 1 ? text.causeIn(text.areas[area], names[own.cause]) : names[own.cause],
    })),
  );
  const [largest] = rows.toSorted((a, b) => b.minutes - a.minutes);
  if (!largest) return null;
  const timeOfEachArea = areas.map(({ area, minutes }) => text.timeIn(text.areas[area], format.duration(minutes)));
  return (
    <ChartFigure
      className="wait-3 wide:col-span-2"
      title={text.mostStopped[largest.area](names[largest.cause])}
      note={text.timeStopped(format.list(timeOfEachArea), stopped.length)}
      table={{
        columns: [messages.shopFloor.loss.reason, times, duration],
        rows: rows.map((row) => ({
          id: row.id,
          cells: [row.name, format.units(row.times), format.duration(row.minutes)],
        })),
      }}
    >
      <BarList
        bars={rows.map(({ id, name, minutes }) => ({
          id,
          name,
          value: format.duration(minutes),
          parts: [{ share: shareOf(minutes, largest.minutes), color: LOSS_COLORS.bakery }],
        }))}
      />
    </ChartFigure>
  );
}

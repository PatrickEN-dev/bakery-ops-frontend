import { stoppedMinutes } from "@/domain/night-floor";
import { stopsByCause } from "@/domain/night-results";
import type { PastNight } from "@/domain/past-night";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { LOSS_COLORS } from "./loss-colors";

export function OvenStops({ nights }: { nights: PastNight[] }) {
  const { messages, format } = useLocalization();
  const text = messages.closedNights;
  const { causes: names } = messages.shopFloor.stop;
  const floors = nights.map(({ floor }) => floor).filter((floor) => stoppedMinutes(floor) > 0);
  const stops = floors.flatMap((floor) => floor.stops);
  const causes = stopsByCause(stops);
  const [largest] = causes;
  if (!largest) return null;
  return (
    <ChartFigure
      className="wait-5 wide:col-span-2"
      title={text.mostStops(names[largest.cause])}
      note={text.stopsNote(format.duration(stoppedMinutes({ stops })), floors.length)}
      table={{
        columns: [messages.shopFloor.loss.reason, text.times, text.duration],
        rows: causes.map(({ cause, times, minutes }) => ({
          id: cause,
          cells: [names[cause], format.units(times), format.duration(minutes)],
        })),
      }}
    >
      <BarList
        bars={causes.map(({ cause, minutes }) => ({
          id: cause,
          name: names[cause],
          value: format.duration(minutes),
          parts: [{ share: shareOf(minutes, largest.minutes), color: LOSS_COLORS.bakery }],
        }))}
      />
    </ChartFigure>
  );
}

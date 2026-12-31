import { isRoomRight, type RoomReading } from "@/domain/night-floor";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { cn } from "../cn";
import { axisLines } from "./axis-lines";

type RoomChartProps = { readings: RoomReading[]; timeOf: (at: string) => string };

export function RoomChart({ readings, timeOf }: RoomChartProps) {
  const { format } = useLocalization();
  const lines = axisLines(Math.max(...readings.map(({ celsius }) => celsius)));
  const highest = lines.at(-1) || 1;
  const moments = readings.map(({ at }) => Date.parse(at));
  const first = Math.min(...moments);
  const span = Math.max(...moments) - first;
  const points = readings.map((reading, index) => ({
    ...reading,
    time: timeOf(reading.at),
    x: shareOf(span === 0 ? index + 0.5 : Date.parse(reading.at) - first, span || readings.length) * 100,
  }));
  const bottomOf = (celsius: number) => ({ bottom: `${(celsius / highest) * 100}%` });

  return (
    <div
      role="img"
      aria-label={points.map(({ time, celsius }) => `${time}: ${format.celsius(celsius)}`).join("; ")}
      className="grid grid-cols-[2.75rem_minmax(0,1fr)] text-note text-soft"
    >
      <div className="relative">
        {lines.map((celsius) => (
          <span key={celsius} className="absolute left-0 translate-y-1/2" style={bottomOf(celsius)}>
            {format.celsius(celsius)}
          </span>
        ))}
      </div>
      <div className="relative mx-2 h-28">
        {lines.map((celsius) => (
          <span
            key={celsius}
            className={cn("absolute -inset-x-2 h-px", celsius === 0 ? "bg-field" : "bg-line-soft")}
            style={bottomOf(celsius)}
          />
        ))}
        <svg
          viewBox={`0 0 100 ${highest}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <path
            d={points.map(({ x, celsius }, index) => `${index === 0 ? "M" : "L"}${x} ${highest - celsius}`).join("")}
            vectorEffect="non-scaling-stroke"
            className="fill-none stroke-chart-brown stroke-2"
            strokeLinejoin="round"
          />
        </svg>
        {points.map((point, index) => (
          <span
            key={index}
            className={cn(
              "absolute size-3 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white forced-color-adjust-none",
              isRoomRight(point) ? "bg-chart-brown" : "bg-alert",
            )}
            style={{ ...bottomOf(point.celsius), left: `${point.x}%` }}
          />
        ))}
      </div>
      <p className="col-start-2 mt-2.5 flex justify-between gap-4">
        <span>{points.at(0)?.time}</span>
        {points.length > 1 && <span>{points.at(-1)?.time}</span>}
      </p>
    </div>
  );
}

import { cn } from "cn";
import { useState } from "react";
import type { IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";
import { axisLines } from "./axis-lines";
import { ChartKey } from "./chart-key";
import { DayPlot } from "./day-plot";

const LOWER = "bg-chart-blue forced-color-adjust-none forced-colors:bg-[CanvasText]";
const UPPER =
  "bg-chart-amber forced-color-adjust-none forced-colors:bg-[Canvas] forced-colors:inset-ring forced-colors:inset-ring-[CanvasText]";

type ColumnChartProps = {
  days: { date: IsoDate; lowerCents: number; upperCents: number }[];
  lowerName: string;
  upperName: string;
  highlightedIndex: number;
};

export function ColumnChart({ days, lowerName, upperName, highlightedIndex }: ColumnChartProps) {
  const { format } = useLocalization();
  const [pointedIndex, setPointedIndex] = useState<number | null>(null);
  const lines = axisLines(Math.max(...days.map(({ lowerCents, upperCents }) => lowerCents + upperCents)));
  const top = lines.at(-1) || 1;
  const selectedIndex = pointedIndex ?? highlightedIndex;
  const selected = days[selectedIndex];

  return (
    <>
      <ChartKey
        heading={selected && format.weekdayAndDate(selected.date)}
        entries={[
          { name: lowerName, swatch: LOWER, value: selected && format.wholePrice(selected.lowerCents) },
          { name: upperName, swatch: UPPER, value: selected && format.wholePrice(selected.upperCents) },
        ]}
      />
      <DayPlot
        dates={days.map(({ date }) => date)}
        lines={lines}
        formatLine={format.wholePrice}
        selectedIndex={selectedIndex}
        describeDay={(index) => {
          const day = days[index];
          return day
            ? `${format.fullDate(day.date)}: ${lowerName} ${format.price(day.lowerCents)}, ${upperName} ${format.price(day.upperCents)}`
            : "";
        }}
        onSelect={setPointedIndex}
      >
        <div className="absolute inset-0 flex">
          {days.map(({ date, lowerCents, upperCents }, index) => (
            <div
              key={date}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5 rounded-t-mark",
                index === selectedIndex && "bg-chart-pointed",
              )}
            >
              <span
                className={cn("w-[68%] max-w-7 rounded-t-[3px]", UPPER)}
                style={{ height: `${(upperCents / top) * 100}%` }}
              />
              <span className={cn("w-[68%] max-w-7", LOWER)} style={{ height: `${(lowerCents / top) * 100}%` }} />
            </div>
          ))}
        </div>
      </DayPlot>
    </>
  );
}

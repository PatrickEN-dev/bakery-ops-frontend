import { useState } from "react";
import type { IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";
import { axisLines } from "./axis-lines";
import { ChartKey } from "./chart-key";
import { DayPlot } from "./day-plot";

type LineChartProps = {
  days: { date: IsoDate; cents: number; centsBefore: number }[];
  name: string;
  nameBefore: string;
};

export function LineChart({ days, name, nameBefore }: LineChartProps) {
  const { format } = useLocalization();
  const [pointedIndex, setPointedIndex] = useState<number | null>(null);
  const lines = axisLines(Math.max(...days.map(({ cents, centsBefore }) => Math.max(cents, centsBefore))));
  const top = lines.at(-1) || 1;
  const pathOf = (values: number[]) =>
    values.map((value, index) => `${index === 0 ? "M" : "L"}${index + 0.5} ${top - value}`).join("");
  const path = pathOf(days.map(({ cents }) => cents));
  const selectedIndex = pointedIndex ?? days.length - 1;
  const selected = days[selectedIndex];

  return (
    <>
      <ChartKey
        heading={selected && format.weekdayAndDate(selected.date)}
        entries={[
          { name, swatch: "bg-chart-green", value: selected && format.wholePrice(selected.cents) },
          { name: nameBefore, swatch: "bg-chart-context", value: selected && format.wholePrice(selected.centsBefore) },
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
            ? `${format.fullDate(day.date)}: ${name} ${format.wholePrice(day.cents)}, ${nameBefore} ${format.wholePrice(day.centsBefore)}`
            : "";
        }}
        onPoint={setPointedIndex}
        onPick={setPointedIndex}
      >
        <svg
          viewBox={`0 0 ${days.length} ${top}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <path d={`${path}V${top}H0.5Z`} className="fill-chart-green/7" />
          <path
            d={pathOf(days.map(({ centsBefore }) => centsBefore))}
            vectorEffect="non-scaling-stroke"
            className="fill-none stroke-chart-context stroke-2"
            strokeLinejoin="round"
          />
          <path
            d={path}
            vectorEffect="non-scaling-stroke"
            className="fill-none stroke-chart-green stroke-[2.5]"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
        {selected && pointedIndex !== null && (
          <div
            className="absolute inset-y-0 w-px bg-field"
            style={{ left: `${((pointedIndex + 0.5) / days.length) * 100}%` }}
          >
            <Marker color="bg-chart-context" height={selected.centsBefore / top} />
            <Marker color="bg-chart-green" height={selected.cents / top} />
          </div>
        )}
      </DayPlot>
    </>
  );
}

function Marker({ color, height }: { color: string; height: number }) {
  return (
    <span
      className={`absolute left-1/2 size-3 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white ${color}`}
      style={{ bottom: `${height * 100}%` }}
    />
  );
}

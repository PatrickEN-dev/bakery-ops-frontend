import { useState } from "react";
import type { DailySales } from "@/domain/sales";
import { useLocalization } from "@/i18n/localization-provider";
import { axisLines } from "./axis-lines";
import { ChartKey } from "./chart-key";
import { DayPlot } from "./day-plot";

type LineChartProps = {
  days: DailySales[];
  name: string;
  nameBefore: string;
};

export function LineChart({ days, name, nameBefore }: LineChartProps) {
  const { format } = useLocalization();
  const [pointedIndex, setPointedIndex] = useState<number | null>(null);
  const lines = axisLines(
    Math.max(...days.map(({ salesCents, salesCentsBefore }) => Math.max(salesCents, salesCentsBefore))),
  );
  const top = lines.at(-1) || 1;
  const pathOf = (values: number[]) =>
    values.map((value, index) => `${index === 0 ? "M" : "L"}${index + 0.5} ${top - value}`).join("");
  const path = pathOf(days.map(({ salesCents }) => salesCents));
  const selectedIndex = pointedIndex ?? days.length - 1;
  const selected = days[selectedIndex];

  return (
    <>
      <ChartKey
        heading={selected && format.weekdayAndDate(selected.deliveryDate)}
        entries={[
          { name, swatch: "bg-chart-brown", value: selected && format.wholePrice(selected.salesCents) },
          {
            name: nameBefore,
            swatch: "bg-chart-context",
            value: selected && format.wholePrice(selected.salesCentsBefore),
          },
        ]}
      />
      <DayPlot
        dates={days.map(({ deliveryDate }) => deliveryDate)}
        lines={lines}
        formatLine={format.wholePrice}
        selectedIndex={selectedIndex}
        describeDay={(index) => {
          const day = days[index];
          return day
            ? `${format.fullDate(day.deliveryDate)}: ${name} ${format.wholePrice(day.salesCents)}, ${nameBefore} ${format.wholePrice(day.salesCentsBefore)}`
            : "";
        }}
        onPoint={setPointedIndex}
        onPick={setPointedIndex}
      >
        <svg
          viewBox={`0 0 ${days.length} ${top}`}
          preserveAspectRatio="none"
          className="draws-along absolute inset-0 size-full overflow-visible"
        >
          <path d={`${path}V${top}H0.5Z`} className="fill-chart-context/10" />
          <path
            d={pathOf(days.map(({ salesCentsBefore }) => salesCentsBefore))}
            vectorEffect="non-scaling-stroke"
            className="fill-none stroke-chart-context stroke-2"
            strokeLinejoin="round"
          />
          <path
            d={path}
            vectorEffect="non-scaling-stroke"
            className="fill-none stroke-chart-brown stroke-[2.5]"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
        {selected && pointedIndex !== null && (
          <div
            className="absolute inset-y-0 w-px bg-field"
            style={{ left: `${((pointedIndex + 0.5) / days.length) * 100}%` }}
          >
            <Marker color="bg-chart-context" height={selected.salesCentsBefore / top} />
            <Marker color="bg-chart-brown" height={selected.salesCents / top} />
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

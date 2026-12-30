import { cn } from "cn";
import { useState, type ReactNode } from "react";
import type { IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";
import { axisLines } from "./axis-lines";
import { ChartKey } from "./chart-key";
import { DayPlot } from "./day-plot";
import { LOSS_COLORS } from "./loss-colors";

type LossDay = { date: IsoDate; bakeryCents: number; customersCents: number };

type ColumnChartProps = {
  days: LossDay[];
  averageCents: number;
  highlightedIndex: number;
  actionFor: (date: IsoDate) => ReactNode;
};

export function ColumnChart({ days, averageCents, highlightedIndex, actionFor }: ColumnChartProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const [pickedIndex, setPickedIndex] = useState(highlightedIndex);
  const [pointedIndex, setPointedIndex] = useState<number | null>(null);
  const lines = axisLines(Math.max(...days.map(({ bakeryCents, customersCents }) => bakeryCents + customersCents)));
  const top = lines.at(-1) || 1;
  const selectedIndex = pointedIndex ?? pickedIndex;
  const selected = days[selectedIndex];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <ChartKey
          heading={selected && format.weekdayAndDate(selected.date)}
          entries={[
            {
              name: text.lostInTheBakery,
              swatch: LOSS_COLORS.bakery,
              value: selected && format.wholePrice(selected.bakeryCents),
            },
            {
              name: text.leftWithCustomers,
              swatch: LOSS_COLORS.customers,
              value: selected && format.wholePrice(selected.customersCents),
            },
            {
              name: text.average(format.wholePrice(averageCents)),
              swatch: "h-0 w-4 rounded-none border-t border-dashed border-ink",
            },
          ]}
        />
        {selected && actionFor(selected.date)}
      </div>
      <DayPlot
        dates={days.map(({ date }) => date)}
        lines={lines}
        formatLine={format.wholePrice}
        selectedIndex={selectedIndex}
        describeDay={(index) => {
          const day = days[index];
          return day
            ? `${format.fullDate(day.date)}: ${text.lostInTheBakery} ${format.price(day.bakeryCents)}, ${text.leftWithCustomers} ${format.price(day.customersCents)}`
            : "";
        }}
        onPoint={setPointedIndex}
        onPick={(index) => {
          setPickedIndex(index);
          setPointedIndex(null);
        }}
      >
        <div className="absolute inset-0 flex">
          {days.map(({ date, bakeryCents, customersCents }, index) => (
            <div
              key={date}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5 rounded-t-mark",
                index === selectedIndex && "bg-chart-pointed",
              )}
            >
              <span
                className={cn("w-[68%] max-w-7 rounded-t-[3px]", LOSS_COLORS.customers)}
                style={{ height: `${(customersCents / top) * 100}%` }}
              />
              <span
                className={cn("w-[68%] max-w-7", LOSS_COLORS.bakery)}
                style={{ height: `${(bakeryCents / top) * 100}%` }}
              />
            </div>
          ))}
        </div>
        <span
          className="absolute inset-x-0 border-t border-dashed border-ink"
          style={{ bottom: `${(averageCents / top) * 100}%` }}
        />
      </DayPlot>
    </>
  );
}

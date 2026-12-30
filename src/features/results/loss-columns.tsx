import { useState, type ReactNode } from "react";
import { axisLines } from "@/components/charts/axis-lines";
import { ChartKey } from "@/components/charts/chart-key";
import { DayPlot } from "@/components/charts/day-plot";
import { cn } from "@/components/cn";
import type { IsoDate } from "@/domain/calendar";
import type { DailyLoss } from "@/domain/losses";
import { useLocalization } from "@/i18n/localization-provider";
import { LOSS_COLORS } from "./loss-colors";

type LossColumnsProps = {
  days: DailyLoss[];
  averageCents: number;
  averageLabel: string;
  highlightedIndex: number;
  actionFor: (date: IsoDate) => ReactNode;
};

export function LossColumns(props: LossColumnsProps) {
  const { days, averageCents, averageLabel, highlightedIndex, actionFor } = props;
  const { messages, format } = useLocalization();
  const text = messages.results;
  const [pickedIndex, setPickedIndex] = useState(highlightedIndex);
  const [pointedIndex, setPointedIndex] = useState<number | null>(null);
  const lines = axisLines(Math.max(...days.map(({ totalLossCents }) => totalLossCents)));
  const top = lines.at(-1) || 1;
  const selectedIndex = pointedIndex ?? pickedIndex;
  const selected = days[selectedIndex];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <ChartKey
          heading={selected && format.weekdayAndDate(selected.deliveryDate)}
          entries={[
            {
              name: text.lostInTheBakery,
              swatch: LOSS_COLORS.bakery,
              value: selected && format.wholePrice(selected.productionLossCents),
            },
            {
              name: text.leftWithCustomers,
              swatch: LOSS_COLORS.customers,
              value: selected && format.wholePrice(selected.salesLossCents),
            },
            {
              name: averageLabel,
              swatch: "h-0 w-4 rounded-none border-t border-dashed border-ink",
            },
          ]}
        />
        {selected && actionFor(selected.deliveryDate)}
      </div>
      <DayPlot
        dates={days.map(({ deliveryDate }) => deliveryDate)}
        lines={lines}
        formatLine={format.wholePrice}
        selectedIndex={selectedIndex}
        describeDay={(index) => {
          const day = days[index];
          return day
            ? `${format.fullDate(day.deliveryDate)}: ${text.lostInTheBakery} ${format.price(day.productionLossCents)}, ${text.leftWithCustomers} ${format.price(day.salesLossCents)}`
            : "";
        }}
        onPoint={setPointedIndex}
        onPick={(index) => {
          setPickedIndex(index);
          setPointedIndex(null);
        }}
      >
        <div className="draws-up absolute inset-0 flex">
          {days.map(({ deliveryDate, productionLossCents, salesLossCents }, index) => (
            <div
              key={deliveryDate}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5 rounded-t-mark",
                index === selectedIndex && "bg-chart-pointed",
              )}
            >
              <span
                className={cn("w-[68%] max-w-7 rounded-t-[3px]", LOSS_COLORS.customers)}
                style={{ height: `${(salesLossCents / top) * 100}%` }}
              />
              <span
                className={cn("w-[68%] max-w-7", LOSS_COLORS.bakery)}
                style={{ height: `${(productionLossCents / top) * 100}%` }}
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

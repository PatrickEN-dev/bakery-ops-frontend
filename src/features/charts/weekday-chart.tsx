import { cn } from "cn";
import { useState } from "react";
import type { WeekdaySales } from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { ChartKey } from "./chart-key";

type WeekdayChartProps = { weekdays: WeekdaySales[]; strongestWeekday: number | null };

export function WeekdayChart({ weekdays, strongestWeekday }: WeekdayChartProps) {
  const { messages, format } = useLocalization();
  const [pointedWeekday, setPointedWeekday] = useState<number | null>(null);
  const highestCents = Math.max(...weekdays.map(({ averageCents }) => averageCents));
  const selected = weekdays.find(({ weekday }) => weekday === (pointedWeekday ?? strongestWeekday));
  return (
    <>
      <ChartKey
        heading={selected && format.weekdayName(selected.weekday)}
        entries={[
          {
            name: messages.charts.averageSales,
            swatch: "bg-chart-green",
            value: selected && format.wholePrice(selected.averageCents),
          },
        ]}
      />
      <div
        aria-hidden="true"
        onPointerLeave={() => setPointedWeekday(null)}
        className="grid min-h-46 grow auto-cols-fr grid-flow-col text-center text-note text-soft"
      >
        {weekdays.map(({ weekday, averageCents }) => (
          <div key={weekday} onPointerEnter={() => setPointedWeekday(weekday)} className="flex flex-col justify-end">
            <div className="flex min-h-0 flex-1 flex-col justify-end border-b border-field px-1">
              <span
                className={cn(
                  "mx-auto w-full max-w-14 rounded-t-[3px] forced-color-adjust-none forced-colors:bg-[CanvasText]",
                  weekday === selected?.weekday ? "bg-chart-green" : "bg-plan",
                )}
                style={{ height: `${shareOf(averageCents, highestCents) * 100}%` }}
              />
            </div>
            <span className="pt-2">{format.shortWeekday(weekday)}</span>
          </div>
        ))}
      </div>
    </>
  );
}

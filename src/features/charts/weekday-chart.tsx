import { cn } from "cn";
import type { WeekdayContrast, WeekdaySales } from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";

type WeekdayChartProps = { weekdays: WeekdaySales[]; contrast: WeekdayContrast | null };

export function WeekdayChart({ weekdays, contrast }: WeekdayChartProps) {
  const { format } = useLocalization();
  const highestCents = Math.max(...weekdays.map(({ averageCents }) => averageCents));
  return (
    <div aria-hidden="true" className="grid min-h-56 grow auto-cols-fr grid-flow-col gap-2 pt-6">
      {weekdays.map((day) => {
        const isStrongest = day.weekday === contrast?.strongest.weekday;
        const isLabelled = isStrongest || day.weekday === contrast?.weakest.weekday;
        return (
          <div key={day.weekday} className="group/day flex flex-col justify-end text-center text-note text-soft">
            <div className="flex min-h-0 flex-1 flex-col justify-end border-b border-field">
              <span
                className={cn(
                  "relative rounded-t-[3px] forced-color-adjust-none forced-colors:bg-[CanvasText]",
                  isStrongest ? "bg-chart-green" : "bg-plan",
                )}
                style={{ height: `${shareOf(day.averageCents, highestCents) * 100}%` }}
              >
                <b
                  className={cn(
                    "absolute bottom-full left-1/2 -translate-x-1/2 pb-1 whitespace-nowrap text-ink",
                    !isLabelled && "invisible group-hover/day:visible",
                  )}
                >
                  {format.shortPrice(day.averageCents)}
                </b>
              </span>
            </div>
            <span className="pt-2">{format.shortWeekday(day.weekday)}</span>
          </div>
        );
      })}
    </div>
  );
}

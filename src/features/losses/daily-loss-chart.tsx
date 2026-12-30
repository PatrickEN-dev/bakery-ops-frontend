import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Panel } from "@/components/panel";
import { weekdayOf } from "@/domain/calendar";
import type { DailyLoss, LossSummary } from "@/domain/losses";
import { useLocalization } from "@/i18n/localization-provider";

const MONDAY = 1;
const AXIS_STEPS_CENTS = [1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 100_000];
const MAX_AXIS_LINES = 4;

const totalCents = (day: DailyLoss) => day.productionLossCents + day.salesLossCents;

const productionFill =
  "bg-loss-production forced-color-adjust-none forced-colors:bg-[CanvasText]";
const salesFill =
  "bg-loss-sales inset-ring inset-ring-loss-sales-edge forced-color-adjust-none forced-colors:bg-[Canvas] forced-colors:inset-ring-[CanvasText]";

type DailyLossChartProps = { days: DailyLoss[]; summary: LossSummary };

export function DailyLossChart({ days, summary }: DailyLossChartProps) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  return (
    <Panel aria-label={text.dailyLabel}>
      <dl className="flex flex-wrap items-end gap-x-14 gap-y-3 px-4 pt-3.5 sheet:px-5 sheet:pt-4.5">
        <Figure label={text.total} value={<span className="text-total">{format.price(summary.totalLossCents)}</span>} />
        <Figure
          label={`${text.productionLoss}, ${text.productionLossMeaning}`}
          swatch={productionFill}
          value={format.price(summary.productionLossCents)}
        />
        <Figure
          label={`${text.salesLoss}, ${text.salesLossMeaning}`}
          swatch={salesFill}
          value={format.price(summary.salesLossCents)}
        />
      </dl>
      <Plot days={days} />
      <DayTable days={days} />
    </Panel>
  );
}

function Figure({ label, swatch, value }: { label: string; swatch?: string; value: ReactNode }) {
  return (
    <div className="max-sheet:w-full">
      <dt className="flex items-center gap-2 text-small text-soft">
        {swatch && <span aria-hidden="true" className={cn("size-[0.6875rem] shrink-0 rounded-mark", swatch)} />}
        {label}
      </dt>
      <dd className="mt-0.5 text-figure font-semibold">{value}</dd>
    </div>
  );
}

function Plot({ days }: { days: DailyLoss[] }) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  const [pointedDay, setPointedDay] = useState<DailyLoss | null>(null);
  const worstDay = days.toSorted((a, b) => totalCents(b) - totalCents(a))[0];
  if (!worstDay) return null;

  const highestCents = totalCents(worstDay);
  const step =
    AXIS_STEPS_CENTS.find((candidate) => highestCents / candidate <= MAX_AXIS_LINES) ?? highestCents;
  const lineCount = Math.max(1, Math.ceil(highestCents / step));
  const topCents = lineCount * step;
  const share = (cents: number) => `${(cents / topCents) * 100}%`;
  const lines = Array.from({ length: lineCount + 1 }, (_, line) => line * step);

  const readDay = pointedDay ?? worstDay;
  const readIndex = days.indexOf(readDay);
  const isInFirstThird = readIndex < days.length / 3;

  return (
    <>
      <p className="sr-only">
        {text.worstDayReading(format.fullDate(worstDay.deliveryDate), format.price(highestCents))}
      </p>
      <div
        aria-hidden="true"
        className="grid grid-cols-[3.25rem_minmax(0,1fr)] pt-7 pr-4 pb-2.5 pl-3 text-note text-soft sheet:pr-5"
      >
        <div className="relative h-50 sheet:h-63">
          {lines.map((cents) => (
            <span key={cents} className="absolute right-2.5 translate-y-1/2" style={{ bottom: share(cents) }}>
              {format.wholePrice(cents)}
            </span>
          ))}
        </div>
        <div className="relative h-50 sheet:h-63" onPointerLeave={() => setPointedDay(null)}>
          {lines.map((cents) => (
            <span
              key={cents}
              className={cn("absolute inset-x-0 h-px", cents === 0 ? "bg-field" : "bg-line-soft")}
              style={{ bottom: share(cents) }}
            />
          ))}
          <div className="absolute inset-0 flex">
            {days.map((day) => (
              <div
                key={day.deliveryDate}
                onPointerEnter={() => setPointedDay(day)}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5 transition-opacity",
                  pointedDay && pointedDay !== day && "opacity-40",
                )}
              >
                <span
                  className={cn("w-[70%] rounded-t-[3px] sheet:w-[62%]", salesFill)}
                  style={{ height: share(day.salesLossCents) }}
                />
                <span
                  className={cn("w-[70%] sheet:w-[62%]", productionFill)}
                  style={{ height: share(day.productionLossCents) }}
                />
              </div>
            ))}
          </div>
          <div
            className={cn(
              "pointer-events-none absolute w-max translate-y-1/2 rounded-control bg-white/90 px-2 py-1 text-small text-ink",
              !isInFirstThird && "text-right",
            )}
            style={{
              bottom: share(totalCents(readDay)),
              [isInFirstThird ? "left" : "right"]: `${
                ((isInFirstThird ? readIndex + 1 : days.length - readIndex) / days.length) * 100
              }%`,
            }}
          >
            <b className="block">{pointedDay ? format.weekdayAndDate(pointedDay.deliveryDate) : text.worstDay}</b>
            {pointedDay ? (
              <>
                {text.production} {format.price(pointedDay.productionLossCents)}
                <br />
                {text.sales} {format.price(pointedDay.salesLossCents)}
              </>
            ) : (
              <>
                {format.weekdayAndDate(worstDay.deliveryDate)}
                <br />
                {format.price(highestCents)}
              </>
            )}
          </div>
        </div>
        <div className="relative col-start-2 h-6">
          {days.map(({ deliveryDate }, index) => {
            const isMonday = weekdayOf(deliveryDate) === MONDAY;
            const isNearTheEnd = index >= days.length - 2;
            const isEverySecondWeek = Math.floor((days.length - index) / 7) % 2 === 1;
            return (
              isMonday && (
                <span
                  key={deliveryDate}
                  className={cn(
                    "absolute top-2 whitespace-nowrap",
                    !isNearTheEnd && "-translate-x-1/2",
                    isEverySecondWeek && "max-sheet:hidden",
                  )}
                  style={isNearTheEnd ? { right: 0 } : { left: `${((index + 0.5) / days.length) * 100}%` }}
                >
                  {format.shortDate(deliveryDate)}
                </span>
              )
            );
          })}
        </div>
      </div>
    </>
  );
}

function DayTable({ days }: { days: DailyLoss[] }) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  return (
    <details className="group border-t border-line-soft">
      <summary className="flex h-11 items-center gap-1.5 rounded-b-panel px-4 font-medium text-accent -outline-offset-2 hover:bg-tint hover:text-accent-deep">
        {text.showTable}
        <ChevronDown aria-hidden="true" className="size-4.5 transition-transform group-open:rotate-180" />
      </summary>
      <table aria-label={text.dailyLabel} className="data-table">
        <thead>
          <tr>
            <th scope="col">{text.day}</th>
            <th scope="col">{text.productionLoss}</th>
            <th scope="col">{text.salesLoss}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.deliveryDate}>
              <th scope="row" className="first-letter:uppercase">{format.weekdayAndDate(day.deliveryDate)}</th>
              <td>{format.price(day.productionLossCents)}</td>
              <td>{format.price(day.salesLossCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

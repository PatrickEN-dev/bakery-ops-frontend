import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Panel } from "@/components/panel";
import { weekdayOf } from "@/domain/calendar";
import type { DailyLoss, LossSummary } from "@/domain/losses";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";

const MONDAY = 1;
const AXIS_STEPS_CENTS = [1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 100_000];
const MAX_AXIS_STEPS = 4;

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
  const [pointedDay, setPointedDay] = useState<DailyLoss | null>(null);
  const worstDay = days.toSorted((a, b) => b.totalLossCents - a.totalLossCents)[0];
  if (!worstDay) return null;

  const lines = axisLines(worstDay.totalLossCents);
  const topCents = lines.at(-1) ?? worstDay.totalLossCents;
  const heightOf = (cents: number) => `${shareOf(cents, topCents) * 100}%`;
  const readDay = pointedDay ?? worstDay;

  return (
    <>
      <p className="sr-only">
        {messages.losses.worstDayReading(
          format.fullDate(worstDay.deliveryDate),
          format.price(worstDay.totalLossCents),
        )}
      </p>
      <div
        aria-hidden="true"
        className="grid grid-cols-[3.25rem_minmax(0,1fr)] pt-7 pr-4 pb-2.5 pl-3 text-note text-soft sheet:pr-5"
      >
        <div className="relative h-50 sheet:h-63">
          {lines.map((cents) => (
            <span key={cents} className="absolute right-2.5 translate-y-1/2" style={{ bottom: heightOf(cents) }}>
              {format.wholePrice(cents)}
            </span>
          ))}
        </div>
        <div className="relative h-50 sheet:h-63" onPointerLeave={() => setPointedDay(null)}>
          {lines.map((cents) => (
            <span
              key={cents}
              className={cn("absolute inset-x-0 h-px", cents === 0 ? "bg-field" : "bg-line-soft")}
              style={{ bottom: heightOf(cents) }}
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
                  style={{ height: heightOf(day.salesLossCents) }}
                />
                <span
                  className={cn("w-[70%] sheet:w-[62%]", productionFill)}
                  style={{ height: heightOf(day.productionLossCents) }}
                />
              </div>
            ))}
          </div>
          <DayReading
            day={readDay}
            isWorstDay={!pointedDay}
            position={days.indexOf(readDay)}
            dayCount={days.length}
            bottom={heightOf(readDay.totalLossCents)}
          />
        </div>
        <DateAxis days={days} />
      </div>
    </>
  );
}

function axisLines(highestCents: number): number[] {
  const step =
    AXIS_STEPS_CENTS.find((candidate) => highestCents / candidate <= MAX_AXIS_STEPS) ?? highestCents;
  const stepCount = Math.max(1, Math.ceil(highestCents / step));
  return Array.from({ length: stepCount + 1 }, (_, index) => index * step);
}

type DayReadingProps = {
  day: DailyLoss;
  isWorstDay: boolean;
  position: number;
  dayCount: number;
  bottom: string;
};

function DayReading({ day, isWorstDay, position, dayCount, bottom }: DayReadingProps) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  const date = format.weekdayAndDate(day.deliveryDate);
  const [title, ...details] = isWorstDay
    ? [text.worstDay, date, format.price(day.totalLossCents)]
    : [
        date,
        `${text.production} ${format.price(day.productionLossCents)}`,
        `${text.sales} ${format.price(day.salesLossCents)}`,
      ];
  const isInFirstThird = position < dayCount / 3;
  const side = isInFirstThird
    ? { left: `${((position + 1) / dayCount) * 100}%` }
    : { right: `${((dayCount - position) / dayCount) * 100}%` };
  return (
    <div
      className={cn(
        "pointer-events-none absolute w-max translate-y-1/2 rounded-control px-2 py-1 text-small text-ink",
        isWorstDay ? "bg-white/90" : "bg-white shadow-hint",
        !isInFirstThird && "text-right",
      )}
      style={{ bottom, ...side }}
    >
      <b className="block first-letter:uppercase">{title}</b>
      {details.map((detail) => (
        <span key={detail} className="block first-letter:uppercase">
          {detail}
        </span>
      ))}
    </div>
  );
}

function DateAxis({ days }: { days: DailyLoss[] }) {
  const { format } = useLocalization();
  const labels = days
    .map(({ deliveryDate }, index) => ({ deliveryDate, index, daysToTheEnd: days.length - index }))
    .filter(({ deliveryDate }) => weekdayOf(deliveryDate) === MONDAY);
  return (
    <div className="relative col-start-2 h-6">
      {labels.map(({ deliveryDate, index, daysToTheEnd }) => {
        const wouldLeaveThePlot = daysToTheEnd <= 2;
        const isEverySecondWeek = Math.floor(daysToTheEnd / 7) % 2 === 1;
        return (
          <span
            key={deliveryDate}
            className={cn(
              "absolute top-2 whitespace-nowrap",
              !wouldLeaveThePlot && "-translate-x-1/2",
              isEverySecondWeek && "max-sheet:hidden",
            )}
            style={wouldLeaveThePlot ? { right: 0 } : { left: `${((index + 0.5) / days.length) * 100}%` }}
          >
            {format.shortDate(deliveryDate)}
          </span>
        );
      })}
    </div>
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

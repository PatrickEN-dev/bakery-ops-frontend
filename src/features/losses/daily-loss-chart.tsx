import { cn } from "cn";
import { useState } from "react";
import { Chevron } from "@/components/chevron";
import { weekdayOf } from "@/domain/calendar";
import type { DailyLoss } from "@/domain/losses";
import { useLocalization } from "@/i18n/localization-provider";

const MONDAY = 1;
const AXIS_STEPS_CENTS = [1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 100_000];
const MAX_AXIS_LINES = 4;

const totalCents = (day: DailyLoss) => day.productionLossCents + day.salesLossCents;

export function DailyLossChart({ days }: { days: DailyLoss[] }) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  const [pointedDay, setPointedDay] = useState<DailyLoss | null>(null);
  const worstDay = days.reduce<DailyLoss | undefined>(
    (worst, day) => (worst && totalCents(worst) >= totalCents(day) ? worst : day),
    undefined,
  );
  if (!worstDay) return null;

  const highestCents = totalCents(worstDay);
  const step =
    AXIS_STEPS_CENTS.find((candidate) => highestCents / candidate <= MAX_AXIS_LINES) ?? highestCents;
  const lineCount = Math.max(1, Math.ceil(highestCents / step));
  const topCents = lineCount * step;
  const height = (cents: number) => `${(cents / topCents) * 100}%`;
  const read = (day: DailyLoss) =>
    text.dayReading(
      format.fullDate(day.deliveryDate),
      format.price(day.productionLossCents),
      format.price(day.salesLossCents),
    );

  return (
    <section aria-label={text.dailyLabel} className="px-4 pt-8 sheet:px-8">
      <div className="flex flex-wrap justify-between gap-x-8 gap-y-2">
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          <LegendItem swatch="bg-ink" name={text.productionLoss} meaning={text.productionLossMeaning} />
          <LegendItem swatch="bg-slate" name={text.salesLoss} meaning={text.salesLossMeaning} />
        </ul>
        <p>{pointedDay ? read(pointedDay) : `${text.worstDay}: ${read(worstDay)}`}</p>
      </div>
      <div aria-hidden="true" className="mt-6 grid grid-cols-[auto_1fr] gap-x-3 text-note text-ink-soft">
        <div className="relative h-60 min-w-12 text-right">
          <span className="invisible">{format.wholePrice(topCents)}</span>
          {Array.from({ length: lineCount + 1 }, (_, line) => (
            <span key={line} className="absolute right-0 translate-y-1/2" style={{ bottom: height(line * step) }}>
              {format.wholePrice(line * step)}
            </span>
          ))}
        </div>
        <div className="relative h-60" onPointerLeave={() => setPointedDay(null)}>
          {Array.from({ length: lineCount + 1 }, (_, line) => (
            <span
              key={line}
              className={cn("absolute inset-x-0 h-px", line === 0 ? "bg-ink" : "bg-floor")}
              style={{ bottom: height(line * step) }}
            />
          ))}
          <div className="absolute inset-0 flex">
            {days.map((day) => (
              <div
                key={day.deliveryDate}
                onPointerEnter={() => setPointedDay(day)}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5",
                  pointedDay && pointedDay.deliveryDate !== day.deliveryDate && "opacity-40",
                )}
              >
                <span className="w-3/4 bg-slate" style={{ height: height(day.salesLossCents) }} />
                <span className="w-3/4 bg-ink" style={{ height: height(day.productionLossCents) }} />
              </div>
            ))}
          </div>
        </div>
        <div className="col-start-2 flex pt-2">
          {days.map(({ deliveryDate }) => (
            <span key={deliveryDate} className="flex flex-1 justify-center whitespace-nowrap">
              <span className="w-0">
                {weekdayOf(deliveryDate) === MONDAY && (
                  <span className="block w-max -translate-x-1/2">{format.shortDate(deliveryDate)}</span>
                )}
              </span>
            </span>
          ))}
        </div>
      </div>
      <details className="group mt-4">
        <summary className="flex min-h-10 w-max cursor-pointer list-none items-center gap-2 underline underline-offset-3 hover:decoration-2 [&::-webkit-details-marker]:hidden">
          {text.showTable}
          <Chevron />
        </summary>
        <table aria-label={text.dailyLabel} className="mt-3 w-full max-w-160">
          <thead>
            <tr className="h-8 text-right text-note font-stretch-88% *:font-semibold">
              <th scope="col" className="text-left">
                {text.day}
              </th>
              <th scope="col">{text.productionLoss}</th>
              <th scope="col">{text.salesLoss}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.deliveryDate} className="h-9 text-right">
                <th scope="row" className="text-left font-normal">
                  {format.weekdayAndDate(day.deliveryDate)}
                </th>
                <td>{format.price(day.productionLossCents)}</td>
                <td>{format.price(day.salesLossCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function LegendItem({ swatch, name, meaning }: { swatch: string; name: string; meaning: string }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={cn("size-3", swatch)} />
      <span>
        <b className="font-semibold">{name}</b>, {meaning}
      </span>
    </li>
  );
}

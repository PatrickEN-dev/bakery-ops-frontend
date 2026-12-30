import { cn } from "cn";
import type { PointerEvent, ReactNode } from "react";
import { DAYS_PER_WEEK, weekdayOf, type IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";

const MONDAY = 1;

type DayPlotProps = {
  dates: IsoDate[];
  lines: number[];
  formatLine: (value: number) => string;
  selectedIndex: number;
  describeDay: (index: number) => string;
  onPoint: (index: number | null) => void;
  onPick: (index: number) => void;
  children: ReactNode;
};

export function DayPlot(props: DayPlotProps) {
  const { dates, lines, formatLine, selectedIndex, describeDay, onPoint, onPick, children } = props;
  const { messages } = useLocalization();
  const highest = lines.at(-1) ?? 0;
  const bottomOf = (value: number) => ({ bottom: `${highest > 0 ? (value / highest) * 100 : 0}%` });

  function dayUnder({ currentTarget, clientX }: PointerEvent<HTMLDivElement>): number {
    const { left, width } = currentTarget.getBoundingClientRect();
    const index = Math.floor(((clientX - left) / width) * dates.length);
    return Math.min(Math.max(index, 0), dates.length - 1);
  }

  return (
    <div className="grid grow grid-cols-[3.25rem_minmax(0,1fr)] grid-rows-[1fr_auto] pt-2 text-note text-soft">
      <div aria-hidden="true" className="relative">
        {lines.map((value) => (
          <span key={value} className="absolute left-0 translate-y-1/2" style={bottomOf(value)}>
            {formatLine(value)}
          </span>
        ))}
      </div>
      <div
        onPointerDown={(event) => onPick(dayUnder(event))}
        onPointerMove={(event) => onPoint(dayUnder(event))}
        onPointerLeave={({ pointerType }) => {
          if (pointerType === "mouse") onPoint(null);
        }}
        className="relative min-h-46 touch-pan-y rounded-mark outline-offset-4 outline-accent has-focus-visible:outline-2 sheet:min-h-60"
      >
        <div aria-hidden="true">
          {lines.map((value) => (
            <span
              key={value}
              className={cn("absolute inset-x-0 h-px", value === 0 ? "bg-field" : "bg-line-soft")}
              style={bottomOf(value)}
            />
          ))}
          {children}
        </div>
        <input
          type="range"
          min={0}
          max={dates.length - 1}
          value={selectedIndex}
          aria-label={messages.charts.day}
          aria-valuetext={describeDay(selectedIndex)}
          onChange={(event) => onPick(event.currentTarget.valueAsNumber)}
          onBlur={() => onPoint(null)}
          className="pointer-events-none absolute inset-0 size-full opacity-0"
        />
      </div>
      <DateLabels dates={dates} />
    </div>
  );
}

function DateLabels({ dates }: { dates: IsoDate[] }) {
  const { format } = useLocalization();
  const showsEveryDay = dates.length <= DAYS_PER_WEEK;
  const labelled = dates
    .map((date, index) => ({ date, index }))
    .filter(({ date }) => showsEveryDay || weekdayOf(date) === MONDAY);
  return (
    <div aria-hidden="true" className="relative col-start-2 h-6">
      {labelled.map(({ date, index }, position) => {
        const isSecondLabel = !showsEveryDay && labelled.length > 2 && (labelled.length - position) % 2 === 0;
        const wouldLeaveThePlot = !showsEveryDay && dates.length - index <= 2;
        return (
          <span
            key={date}
            className={cn(
              "absolute top-2 whitespace-nowrap",
              !wouldLeaveThePlot && "-translate-x-1/2",
              isSecondLabel && "max-sheet:hidden",
            )}
            style={wouldLeaveThePlot ? { right: 0 } : { left: `${((index + 0.5) / dates.length) * 100}%` }}
          >
            {showsEveryDay ? format.shortWeekday(weekdayOf(date)) : format.shortDate(date)}
          </span>
        );
      })}
    </div>
  );
}

import { cn } from "cn";
import type { PointerEvent, ReactNode } from "react";
import { weekdayOf, type IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";

const MONDAY = 1;
const DAYS_PER_WEEK = 7;

type DayPlotProps = {
  dates: IsoDate[];
  lines: number[];
  formatLine: (value: number) => string;
  selectedIndex: number;
  describeDay: (index: number) => string;
  onSelect: (index: number | null) => void;
  children: ReactNode;
};

export function DayPlot(props: DayPlotProps) {
  const { dates, lines, formatLine, selectedIndex, describeDay, onSelect, children } = props;
  const { messages } = useLocalization();
  const highest = lines.at(-1) ?? 0;
  const bottomOf = (value: number) => ({ bottom: `${highest > 0 ? (value / highest) * 100 : 0}%` });

  function selectPointedDay({ currentTarget, clientX }: PointerEvent<HTMLDivElement>) {
    const { left, width } = currentTarget.getBoundingClientRect();
    const index = Math.floor(((clientX - left) / width) * dates.length);
    onSelect(Math.min(Math.max(index, 0), dates.length - 1));
  }

  return (
    <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] pt-2 text-note text-soft">
      <div aria-hidden="true" className="relative">
        {lines.map((value) => (
          <span key={value} className="absolute left-0 translate-y-1/2" style={bottomOf(value)}>
            {formatLine(value)}
          </span>
        ))}
      </div>
      <div
        onPointerDown={selectPointedDay}
        onPointerMove={selectPointedDay}
        onPointerLeave={({ pointerType }) => {
          if (pointerType === "mouse") onSelect(null);
        }}
        className="relative h-46 touch-pan-y rounded-mark outline-offset-4 outline-accent has-focus-visible:outline-2 sheet:h-60"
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
          onChange={(event) => onSelect(event.currentTarget.valueAsNumber)}
          onBlur={() => onSelect(null)}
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
  return (
    <div aria-hidden="true" className="relative col-start-2 h-6">
      {dates.map((date, index) => {
        if (!showsEveryDay && weekdayOf(date) !== MONDAY) return null;
        const wouldLeaveThePlot = !showsEveryDay && dates.length - index <= 2;
        return (
          <span
            key={date}
            className={cn("absolute top-2 whitespace-nowrap", !wouldLeaveThePlot && "-translate-x-1/2")}
            style={wouldLeaveThePlot ? { right: 0 } : { left: `${((index + 0.5) / dates.length) * 100}%` }}
          >
            {showsEveryDay ? format.shortWeekday(weekdayOf(date)) : format.shortDate(date)}
          </span>
        );
      })}
    </div>
  );
}

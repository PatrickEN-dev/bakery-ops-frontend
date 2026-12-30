import { cn } from "cn";
import { useLocalization } from "@/i18n/localization-provider";
import { axisLines } from "./axis-lines";
import { spreadLabels } from "./spread-labels";

const RATE_STEP = 0.05;
const LABEL_GAP_PERCENT = 7;
const LABEL_ROOM = 0.78;

type DotChartProps = {
  dots: { id: string; name: string; cents: number; rate: number }[];
  highlightedId: string;
};

export function DotChart({ dots, highlightedId }: DotChartProps) {
  const { messages, format } = useLocalization();
  const rates = dots.map(({ rate }) => rate);
  const lowestRate = Math.floor(Math.min(...rates) / RATE_STEP - 0.5) * RATE_STEP;
  const highestRate = Math.ceil(Math.max(...rates) / RATE_STEP + 0.5) * RATE_STEP;
  const rateLines = Array.from(
    { length: Math.round((highestRate - lowestRate) / RATE_STEP) + 1 },
    (_, index) => lowestRate + index * RATE_STEP,
  );
  const centLines = axisLines(Math.max(...dots.map(({ cents }) => cents)));
  const highestCents = centLines.at(-1) || 1;
  const placed = dots.map((dot) => {
    const left = dot.cents / highestCents;
    return {
      ...dot,
      left,
      bottom: ((dot.rate - lowestRate) / (highestRate - lowestRate)) * 100,
      isLabelOnTheLeft: left > LABEL_ROOM,
    };
  });
  const labelsOf = (isLabelOnTheLeft: boolean) =>
    spreadLabels(
      placed
        .filter((dot) => dot.isLabelOnTheLeft === isLabelOnTheLeft)
        .map(({ id, bottom }) => ({ id, position: bottom })),
      LABEL_GAP_PERCENT,
    );
  const labelBottoms = new Map([...labelsOf(true), ...labelsOf(false)]);

  return (
    <div aria-hidden="true" className="grid grid-cols-[2.75rem_minmax(0,1fr)] text-note text-soft">
      <span className="col-span-2 pb-3">{messages.charts.margin}</span>
      <div className="relative">
        {rateLines.map((rate, index) => (
          <span
            key={rate}
            className="absolute left-0 translate-y-1/2"
            style={{ bottom: `${(index / (rateLines.length - 1)) * 100}%` }}
          >
            {format.wholePercent(rate)}
          </span>
        ))}
      </div>
      <div className="relative h-76">
        {rateLines.map((rate, index) => (
          <span
            key={rate}
            className={cn("absolute inset-x-0 h-px", index === 0 ? "bg-field" : "bg-line-soft")}
            style={{ bottom: `${(index / (rateLines.length - 1)) * 100}%` }}
          />
        ))}
        <span className="absolute top-2 right-0">{messages.charts.sellsAndEarnsALot}</span>
        <span className="absolute bottom-2 left-2">{messages.charts.sellsAndEarnsLittle}</span>
        {placed.map(({ id, name, left, bottom, isLabelOnTheLeft }) => {
          const labelSide = isLabelOnTheLeft ? { right: `${(1 - left) * 100}%` } : { left: `${left * 100}%` };
          return (
            <span key={id} className={cn(id === highlightedId && "font-semibold", "text-small text-ink")}>
              <span
                className="absolute size-4 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white bg-chart-green"
                style={{ left: `${left * 100}%`, bottom: `${bottom}%` }}
              />
              <span
                className="absolute mx-3.5 translate-y-1/2 whitespace-nowrap"
                style={{ bottom: `${labelBottoms.get(id) ?? bottom}%`, ...labelSide }}
              >
                {name}
              </span>
            </span>
          );
        })}
      </div>
      <div className="relative col-start-2 h-6">
        {centLines.slice(1).map((cents) => (
          <span
            key={cents}
            className={cn("absolute top-2", cents === highestCents ? "right-0" : "-translate-x-1/2")}
            style={cents === highestCents ? undefined : { left: `${(cents / highestCents) * 100}%` }}
          >
            {format.wholePrice(cents)}
          </span>
        ))}
      </div>
      <span className="col-span-2 pt-1.5 text-right">{messages.charts.sold}</span>
    </div>
  );
}

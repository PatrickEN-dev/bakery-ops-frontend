import { cn } from "cn";
import { useState } from "react";
import { useLocalization } from "@/i18n/localization-provider";

const GAP = 0.9;

type DonutChartProps = {
  parts: { id: string; name: string; share: number; cents: number; stroke: string; swatch: string }[];
};

export function DonutChart({ parts }: DonutChartProps) {
  const { format } = useLocalization();
  const [pointedId, setPointedId] = useState<string | null>(null);
  const shown = parts.find(({ id }) => id === pointedId) ?? parts[0];
  const startOf = (index: number) => parts.slice(0, index).reduce((total, { share }) => total + share * 100, 0);
  return (
    <div className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] items-center gap-6 max-[24rem]:grid-cols-1 desk:grid-cols-1 desk:gap-5">
      <div aria-hidden="true" className="relative max-[24rem]:mx-auto max-[24rem]:w-47 desk:mx-auto desk:w-47">
        <svg viewBox="0 0 100 100" className="block w-full -rotate-90">
          {parts.map(({ id, share, stroke }, index) => (
            <circle
              key={id}
              cx="50"
              cy="50"
              r="41"
              pathLength={100}
              strokeDasharray={`${Math.max(share * 100 - GAP, 0)} 100`}
              strokeDashoffset={-startOf(index)}
              onPointerEnter={() => setPointedId(id)}
              onPointerLeave={() => setPointedId(null)}
              className={cn(
                "fill-none stroke-17 transition-opacity",
                stroke,
                pointedId && pointedId !== id && "opacity-35",
              )}
            />
          ))}
        </svg>
        {shown && (
          <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <b className="text-result desk:text-total">{format.wholePercent(shown.share)}</b>
            <span className="max-w-[60%] text-note text-soft">{shown.name}</span>
          </p>
        )}
      </div>
      <ul>
        {parts.map(({ id, name, share, cents, swatch }) => (
          <li
            key={id}
            onPointerEnter={() => setPointedId(id)}
            onPointerLeave={() => setPointedId(null)}
            className="grid min-h-9 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-line-soft first:border-t-0"
          >
            <span aria-hidden="true" className={cn("size-2.5 rounded-mark", swatch)} />
            <span>
              {name}
              <span className="sr-only">: {format.wholePrice(cents)}, </span>
            </span>
            <b>{format.wholePercent(share)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

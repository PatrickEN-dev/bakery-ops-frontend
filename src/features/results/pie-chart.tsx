import { useState } from "react";
import { cn } from "@/components/cn";
import { useLocalization } from "@/i18n/localization-provider";

const GAP = 0.5;

type PieChartProps = {
  parts: { id: string; name: string; share: number; stroke: string; swatch: string }[];
};

export function PieChart({ parts }: PieChartProps) {
  const { format } = useLocalization();
  const [pointedId, setPointedId] = useState<string | null>(null);
  const startOf = (index: number) => parts.slice(0, index).reduce((total, { share }) => total + share * 100, 0);
  return (
    <div className="@container flex grow flex-col justify-center">
      <div className="grid items-center gap-5 @min-[19rem]:grid-cols-[6.5rem_minmax(0,1fr)] @min-[30rem]:grid-cols-[12rem_minmax(0,24rem)] @min-[30rem]:gap-10">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="mx-auto block w-full max-w-44 -rotate-90 @min-[30rem]:max-w-none"
        >
          {parts.map(({ id, share, stroke }, index) => (
            <circle
              key={id}
              cx="50"
              cy="50"
              r="25"
              pathLength={100}
              strokeDasharray={`${Math.max(share * 100 - GAP, 0)} 100`}
              strokeDashoffset={-startOf(index)}
              onPointerEnter={() => setPointedId(id)}
              onPointerLeave={() => setPointedId(null)}
              className={cn(
                "fill-none stroke-50 transition-opacity",
                stroke,
                pointedId && pointedId !== id && "opacity-35",
              )}
            />
          ))}
        </svg>
        <ul className="item-cards gap-1 *:px-3">
          {parts.map(({ id, name, share, swatch }) => (
            <li
              key={id}
              onPointerEnter={() => setPointedId(id)}
              onPointerLeave={() => setPointedId(null)}
              className="flex min-h-9 items-center gap-2.5"
            >
              <span
                aria-hidden="true"
                className={cn("size-2.5 shrink-0 rounded-mark forced-color-adjust-none", swatch)}
              />
              <span className="flex-1">{name}</span>
              <b>{format.wholePercent(share)}</b>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

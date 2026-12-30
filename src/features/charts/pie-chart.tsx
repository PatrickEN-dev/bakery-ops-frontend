import { cn } from "cn";
import { useState } from "react";
import { useLocalization } from "@/i18n/localization-provider";

const GAP = 0.5;

type PieChartProps = {
  parts: { id: string; name: string; share: number; percentage: number; stroke: string; swatch: string }[];
};

export function PieChart({ parts }: PieChartProps) {
  const { format } = useLocalization();
  const [pointedId, setPointedId] = useState<string | null>(null);
  const startOf = (index: number) => parts.slice(0, index).reduce((total, { share }) => total + share * 100, 0);
  return (
    <div className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-6 max-[24rem]:grid-cols-1 sheet:grid-cols-[12rem_minmax(0,24rem)] sheet:gap-10 wide:grid-cols-1 wide:gap-5">
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        className="block w-full -rotate-90 max-[24rem]:mx-auto max-[24rem]:w-44 wide:mx-auto wide:w-48"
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
      <ul className="divide-y divide-line-soft">
        {parts.map(({ id, name, percentage, swatch }) => (
          <li
            key={id}
            onPointerEnter={() => setPointedId(id)}
            onPointerLeave={() => setPointedId(null)}
            className="flex min-h-9 items-center gap-2.5"
          >
            <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-mark", swatch)} />
            <span className="flex-1">{name}</span>
            <b>{format.wholePercent(percentage / 100)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { cn } from "@/components/cn";

type BarListProps = {
  bars: { id: string; name: string; value: string; detail?: string; parts: { share: number; color: string }[] }[];
  valueHeading?: string;
  detailHeading?: string;
};

export function BarList({ bars, valueHeading, detailHeading }: BarListProps) {
  return (
    <ul
      className={cn(
        "grid grid-cols-[fit-content(45%)_minmax(3rem,1fr)_auto] gap-x-3.5",
        detailHeading && "sheet:grid-cols-[fit-content(45%)_minmax(3rem,1fr)_auto_auto]",
      )}
    >
      {(valueHeading || detailHeading) && (
        <li
          aria-hidden="true"
          className={cn(
            "col-span-full grid min-h-5 grid-cols-subgrid text-note text-soft",
            !valueHeading && "max-sheet:hidden",
          )}
        >
          <span className="col-start-3 text-right">{valueHeading}</span>
          {detailHeading && <span className="text-right max-sheet:hidden">{detailHeading}</span>}
        </li>
      )}
      {bars.map(({ id, name, value, detail, parts }) => (
        <li key={id} className="col-span-full grid min-h-8 grid-cols-subgrid items-center py-1">
          <span>{name}</span>
          <span aria-hidden="true" className="draws-along flex h-full items-center gap-0.5">
            {parts.map(({ share, color }) => (
              <span
                key={color}
                className={cn("h-3.5 forced-color-adjust-none last:rounded-r-[3px]", color)}
                style={{ width: `${Math.max(share, 0) * 100}%` }}
              />
            ))}
          </span>
          <b className="text-right whitespace-nowrap">{value}</b>
          {detailHeading && (
            <span className="text-right text-note whitespace-nowrap text-soft max-sheet:hidden">{detail}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

import { cn } from "@/components/cn";

type BarListProps = {
  bars: { id: string; name: string; value: string; detail?: string; parts: { share: number; color: string }[] }[];
  reference?: { share: number; label: string };
  valueHeading?: string;
  detailHeading?: string;
};

export function BarList({ bars, reference, valueHeading, detailHeading }: BarListProps) {
  return (
    <ul
      className={cn(
        "grid grid-cols-[fit-content(45%)_minmax(3rem,1fr)_auto] gap-x-3.5",
        detailHeading && "sheet:grid-cols-[fit-content(45%)_minmax(3rem,1fr)_auto_auto]",
      )}
    >
      {(reference || valueHeading || detailHeading) && (
        <li
          aria-hidden="true"
          className={cn(
            "col-span-full grid grid-cols-subgrid text-note text-soft",
            !reference && !valueHeading && "max-sheet:hidden",
          )}
        >
          <span className="relative col-start-2 h-5">
            {reference && (
              <span
                className={cn("absolute whitespace-nowrap", reference.share > 0.5 ? "-translate-x-full pr-1" : "pl-1")}
                style={{ left: `${reference.share * 100}%` }}
              >
                {reference.label}
              </span>
            )}
          </span>
          <span className="text-right">{valueHeading}</span>
          {detailHeading && <span className="text-right max-sheet:hidden">{detailHeading}</span>}
        </li>
      )}
      {bars.map(({ id, name, value, detail, parts }) => (
        <li key={id} className="col-span-full grid min-h-8 grid-cols-subgrid items-center">
          <span>{name}</span>
          <span aria-hidden="true" className="relative flex h-full items-center gap-0.5">
            {parts.map(({ share, color }) => (
              <span
                key={color}
                className={cn("h-3.5 forced-color-adjust-none last:rounded-r-[3px]", color)}
                style={{ width: `${Math.max(share, 0) * 100}%` }}
              />
            ))}
            {reference && (
              <span
                className="absolute inset-y-0 border-l border-dashed border-field"
                style={{ left: `${reference.share * 100}%` }}
              />
            )}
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

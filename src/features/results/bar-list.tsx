import { cn } from "@/components/cn";

type BarListProps = {
  bars: { id: string; name: string; value: string; detail?: string; parts: { share: number; color: string }[] }[];
  valueHeading?: string;
  detailHeading?: string;
  showsDetailOnPhones?: boolean;
};

export function BarList({ bars, valueHeading, detailHeading, showsDetailOnPhones }: BarListProps) {
  return (
    <ul
      className={cn(
        "grid grid-cols-[fit-content(45%)_minmax(2.5rem,1fr)_auto] gap-x-3.5 gap-y-1",
        detailHeading && "sheet:grid-cols-[fit-content(45%)_minmax(2.5rem,1fr)_auto_auto]",
      )}
    >
      {(valueHeading || detailHeading) && (
        <li
          aria-hidden="true"
          className={cn(
            "col-span-full grid min-h-5 grid-cols-subgrid px-3 text-note text-soft",
            !valueHeading && "max-sheet:hidden",
          )}
        >
          <span className="col-start-3 text-right">{valueHeading}</span>
          {detailHeading && <span className="text-right max-sheet:hidden">{detailHeading}</span>}
        </li>
      )}
      {bars.map(({ id, name, value, detail, parts }) => (
        <li key={id} className="col-span-full item-card grid min-h-9 grid-cols-subgrid items-center px-3 py-1">
          <span className="min-w-24 first-letter:uppercase">{name}</span>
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
            <span
              className={cn(
                "text-note whitespace-nowrap text-soft sheet:text-right",
                showsDetailOnPhones ? "empty:hidden max-sheet:col-span-full" : "max-sheet:hidden",
              )}
            >
              {detail}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

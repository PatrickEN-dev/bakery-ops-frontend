import { cn } from "cn";

type BarListProps = {
  bars: { id: string; name: string; value: string; parts: { share: number; color: string }[] }[];
  reference?: { share: number; label: string };
  valueHeading?: string;
};

export function BarList({ bars, reference, valueHeading }: BarListProps) {
  return (
    <ul className="grid grid-cols-[fit-content(45%)_minmax(3rem,1fr)_auto] gap-x-3.5">
      {(reference || valueHeading) && (
        <li aria-hidden="true" className="col-span-3 grid grid-cols-subgrid text-note text-soft">
          <span className="relative col-start-2 h-5">
            {reference && (
              <span
                className={cn(
                  "absolute whitespace-nowrap",
                  reference.share > 0.5 ? "-translate-x-full pr-1" : "pl-1",
                )}
                style={{ left: `${reference.share * 100}%` }}
              >
                {reference.label}
              </span>
            )}
          </span>
          <span className="text-right">{valueHeading}</span>
        </li>
      )}
      {bars.map(({ id, name, value, parts }) => (
        <li key={id} className="col-span-3 grid min-h-8 grid-cols-subgrid items-center">
          <span>{name}</span>
          <span aria-hidden="true" className="relative flex h-full items-center gap-0.5">
            {parts.map(({ share, color }) => (
              <span
                key={color}
                className={cn("h-3.5 last:rounded-r-[3px]", color)}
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
        </li>
      ))}
    </ul>
  );
}

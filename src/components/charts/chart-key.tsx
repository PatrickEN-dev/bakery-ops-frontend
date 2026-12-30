import { cn } from "../cn";

type ChartKeyProps = {
  heading?: string;
  entries: { name: string; swatch: string; value?: string }[];
};

export function ChartKey({ heading, entries }: ChartKeyProps) {
  return (
    <div aria-hidden="true" className="mb-3 flex min-h-5 flex-wrap items-center gap-x-5 gap-y-1 text-small text-soft">
      {heading && <b className="text-ink first-letter:uppercase max-sheet:w-full">{heading}</b>}
      {entries.map(({ name, swatch, value }) => (
        <span key={name} className="flex items-center gap-2">
          <span className={cn("size-2.5 shrink-0 rounded-mark forced-color-adjust-none", swatch)} />
          {name}
          {value && <b className="text-ink">{value}</b>}
        </span>
      ))}
    </div>
  );
}

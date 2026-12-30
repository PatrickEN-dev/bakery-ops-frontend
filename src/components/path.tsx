import { cn } from "./cn";

export type PathPart =
  { kind: "stage" | "loss"; label: string; value: string; details?: string[] } | { kind: "no-loss"; text: string };

export function Path({ label, parts }: { label: string; parts: PathPart[] }) {
  return (
    <ol aria-label={label} className="grid sheet:auto-cols-fr sheet:grid-flow-col sheet:grid-rows-[auto_auto_1fr]">
      {parts.map((part) => (
        <li
          key={part.kind === "no-loss" ? part.text : part.label}
          className={cn(
            "relative pb-5 pl-7 last:pb-0 sheet:row-span-3 sheet:grid sheet:grid-rows-subgrid sheet:pt-7 sheet:pr-4 sheet:pb-0 sheet:pl-0 sheet:last:pr-0",
            "not-last:before:absolute not-last:before:top-2.5 not-last:before:-bottom-2.5 not-last:before:left-1.25 not-last:before:border-l-2 not-last:before:border-line max-sheet:not-last:before:draws-down",
            "sheet:not-last:before:top-1.25 sheet:not-last:before:right-0 sheet:not-last:before:bottom-auto sheet:not-last:before:left-0 sheet:not-last:before:border-t-2 sheet:not-last:before:border-l-0 sheet:not-last:before:draws-along",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "absolute left-0 rounded-full border-2",
              part.kind === "stage"
                ? "top-1.25 size-3 border-accent bg-accent sheet:top-0"
                : "top-1.75 left-0.5 size-2 border-soft bg-white sheet:top-0.5",
            )}
          />
          {part.kind === "no-loss" ? (
            <span className="text-soft sheet:row-span-3">{part.text}</span>
          ) : (
            <>
              <span className="flex items-baseline justify-between gap-4 sheet:contents">
                <span className={part.kind === "stage" ? "font-medium" : "text-soft"}>{part.label}</span>
                <b className="whitespace-nowrap sheet:text-figure">{part.value}</b>
              </span>
              <span className="grid content-start text-note text-soft empty:hidden sheet:text-body">
                {part.details?.map((detail) => (
                  <span key={detail}>{detail}</span>
                ))}
              </span>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}

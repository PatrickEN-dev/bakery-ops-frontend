import { cn } from "cn";

const MAX_BATCH_MARKS = 6;
const MAX_DAY_MARKS = 14;

const batchLooks = {
  current: { track: "bg-track-band", fill: "bg-accent" },
  planned: { track: "bg-track", fill: "bg-plan" },
};

type BatchMarksProps = { batches: number; look?: keyof typeof batchLooks; className?: string };

export function BatchMarks({ batches, look = "current", className }: BatchMarksProps) {
  const { track, fill } = batchLooks[look];
  const markCount = batches > MAX_BATCH_MARKS ? 0 : Math.ceil(batches);
  return (
    <span aria-hidden="true" className={cn("flex h-2 gap-0.5", className)}>
      {Array.from({ length: markCount }, (_, index) => (
        <Mark
          key={index}
          filled={batches - index}
          track={cn("w-3.5 sheet:w-2 roomy:w-3", track)}
          fill={fill}
        />
      ))}
    </span>
  );
}

type DayMarksProps = { days: number; neededDays: number; isShort: boolean };

export function DayMarks({ days, neededDays, isShort }: DayMarksProps) {
  const shownDays = Math.min(MAX_DAY_MARKS, days);
  return (
    <span
      aria-hidden="true"
      className="relative flex h-3 shrink-0 gap-0.5 [--mark:0.5rem] sheet:h-3.5 sheet:w-[calc(14*(var(--mark)+0.125rem))] sheet:[--mark:0.4375rem] wide:[--mark:0.5625rem]"
      style={{ minWidth: `calc(${neededDays} * (var(--mark) + 0.125rem) + 0.125rem)` }}
    >
      {Array.from({ length: Math.ceil(shownDays) }, (_, day) => (
        <Mark
          key={day}
          filled={shownDays - day}
          track={cn("w-(--mark)", isShort ? "bg-alert-track" : "bg-track")}
          fill={isShort ? "bg-alert" : day < neededDays ? "bg-accent" : "bg-plan"}
        />
      ))}
      <span
        className="absolute -inset-y-1 w-0.5 rounded-mark bg-ink ring-1 ring-white forced-color-adjust-none forced-colors:bg-[CanvasText]"
        style={{ left: `calc(${neededDays} * (var(--mark) + 0.125rem) - 0.125rem)` }}
      />
    </span>
  );
}

type MarkProps = { filled: number; track: string; fill: string };

function Mark({ filled, track, fill }: MarkProps) {
  return (
    <span
      className={cn(
        "shrink-0 overflow-hidden rounded-mark forced-colors:border forced-colors:border-[CanvasText]",
        track,
      )}
    >
      <span
        className={cn("block h-full forced-color-adjust-none forced-colors:bg-[CanvasText]", fill)}
        style={{ width: `${Math.min(1, filled) * 100}%` }}
      />
    </span>
  );
}

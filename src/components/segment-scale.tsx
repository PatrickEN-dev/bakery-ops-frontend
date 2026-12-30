import { cn } from "cn";

const MAX_SEGMENTS = 24;

type SegmentScaleProps = { value: number; longest: number; className?: string };

export function SegmentScale({ value, longest, className }: SegmentScaleProps) {
  const longestSegments = Math.ceil(longest);
  if (longestSegments > MAX_SEGMENTS) return null;
  return (
    <div
      aria-hidden="true"
      style={{ "--longest": longestSegments }}
      className={cn("flex h-4 gap-[3px]", className)}
    >
      {Array.from({ length: Math.ceil(value) }, (_, index) => (
        <span
          key={index}
          className="w-[min(38px,calc((100%-3px*(var(--longest)-1))/var(--longest)))] border-[1.5px] border-ink"
        >
          <span
            className="block h-full bg-ink"
            style={{ width: `${Math.min(1, value - index) * 100}%` }}
          />
        </span>
      ))}
    </div>
  );
}

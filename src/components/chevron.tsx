import { cn } from "cn";

export function Chevron({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={cn("size-3 fill-none stroke-ink stroke-2 group-open:rotate-180", className)}
    >
      <path d="M2 4l4 4 4-4" />
    </svg>
  );
}

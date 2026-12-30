import { Check } from "lucide-react";
import type { nightSteps } from "@/domain/night-steps";
import { cn } from "./cn";

type StepMarkerProps = {
  position: number;
  state: ReturnType<typeof nightSteps>[number]["state"];
  className?: string;
};

const colors = { done: "bg-band text-accent", current: "bg-action text-white", later: "bg-side text-soft" };

export function StepMarker({ position, state, className }: StepMarkerProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full text-note font-semibold",
        colors[state],
        className,
      )}
    >
      {state === "done" ? <Check className="size-4 stroke-[2.5]" /> : position}
    </span>
  );
}

import { Check } from "lucide-react";
import type { nightSteps } from "@/domain/night-steps";
import { cn } from "./cn";

type StepMarkerProps = {
  position: number;
  state: ReturnType<typeof nightSteps>[number]["state"];
};

const colors = {
  done: "bg-item-on-white text-accent",
  current: "bg-honey text-ink",
  later: "bg-item-on-white text-soft",
};

export function StepMarker({ position, state }: StepMarkerProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full text-note font-semibold",
        colors[state],
      )}
    >
      {state === "done" ? <Check className="size-4 stroke-[2.5]" /> : position}
    </span>
  );
}

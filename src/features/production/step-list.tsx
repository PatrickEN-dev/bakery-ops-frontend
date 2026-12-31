import { cn } from "@/components/cn";
import { StepMarker } from "@/components/step-marker";
import type { Product } from "@/domain/catalog";
import { nightYield } from "@/domain/night-path";
import { nightSteps, type NightStep } from "@/domain/night-steps";
import type { ProductionRun } from "@/domain/production-run";
import { describeFinishedStep } from "@/i18n/describe-finished-step";
import { useLocalization } from "@/i18n/localization-provider";
import { ReopenButton } from "./reopen-button";

type StepListProps = { run: ProductionRun; products: Product[]; isReopening: boolean; onReopen: () => void };

export function StepList({ run, products, isReopening, onReopen }: StepListProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const steps = nightSteps(run.stage);
  const lastFinished = steps.findLast(({ state }) => state === "done");
  const ratio = "produced" in run && !run.losses?.length ? nightYield(run) : null;

  const resultOf = (step: NightStep) => {
    const result = describeFinishedStep(localization, run, step, products);
    return result && step === "picked" && ratio !== null ? text.withYield(result, format.percent(ratio)) : result;
  };

  return (
    <ol
      aria-label={text.steps}
      className={cn(
        "grid gap-1 px-1 sheet:gap-3 sheet:px-6 sheet:pt-1 sheet:pb-3",
        !lastFinished && "max-sheet:hidden",
      )}
    >
      {steps.map((entry, index) => {
        const { step, state } = entry;
        const isDone = state === "done";
        return (
          <li
            key={step}
            aria-current={state === "current" ? "step" : undefined}
            className={cn("flex items-start gap-3", !isDone && "max-sheet:hidden")}
          >
            <StepMarker position={index + 1} state={state} className={isDone ? "bg-white" : undefined} />
            <span className="min-w-0 flex-1 pt-0.5">
              <span className={cn("block", state === "current" && "font-semibold", state === "later" && "text-soft")}>
                {text.tasks[step]}
              </span>
              {state !== "current" && (
                <span className="block text-note text-soft">{isDone ? resultOf(step) : text.toDo}</span>
              )}
            </span>
            {entry === lastFinished && <ReopenButton isReopening={isReopening} onReopen={onReopen} className="-my-2" />}
          </li>
        );
      })}
    </ol>
  );
}

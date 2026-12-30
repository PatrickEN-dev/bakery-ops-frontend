import { Pencil } from "lucide-react";
import { Button } from "@/components/button";
import { cn } from "@/components/cn";
import { StepMarker } from "@/components/step-marker";
import type { Catalog } from "@/domain/catalog";
import { nightSteps, type NightStep } from "@/domain/night-steps";
import { pickingYield, type ProductionRun } from "@/domain/production-run";
import { describeFinishedStep } from "@/i18n/describe-finished-step";
import { useLocalization } from "@/i18n/localization-provider";

type StepListProps = { run: ProductionRun; catalog: Catalog; isReopening: boolean; onReopen: () => void };

export function StepList({ run, catalog, isReopening, onReopen }: StepListProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const steps = nightSteps(run.stage);
  const lastFinished = steps.findLast(({ state }) => state === "done");
  const ratio = "produced" in run ? pickingYield(run.picked, run.produced, catalog) : null;

  const resultOf = (step: NightStep) => {
    const result = describeFinishedStep(localization, run, step, catalog.products);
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
            {entry === lastFinished && (
              <Button variant="quiet" focusableWhenDisabled disabled={isReopening} onClick={onReopen} className="-my-2">
                <Pencil aria-hidden="true" className="size-4" />
                {text.reopen}
              </Button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

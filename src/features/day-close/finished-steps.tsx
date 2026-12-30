import { Check, Pencil } from "lucide-react";
import { Button } from "@/components/button";
import type { Catalog } from "@/domain/catalog";
import { pickingYield, totalGrams, totalUnits, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type FinishedStepsProps = {
  run: ProductionRun;
  catalog: Catalog;
  isReopening: boolean;
  onReopen: () => void;
};

export function FinishedSteps({ run, catalog, isReopening, onReopen }: FinishedStepsProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const unitCount = (units: number) => messages.unitCount(units, format.units(units));

  const steps: string[] = [];
  if (run.stage !== "open") steps.push(text.pickingDone(format.kilograms(totalGrams(run.picked))));
  if (run.stage === "produced" || run.stage === "dispatched") {
    const ratio = pickingYield(run.picked, run.produced, catalog);
    const units = unitCount(totalUnits(run.produced));
    steps.push(
      ratio === null ? text.productionDone(units) : text.productionDoneWithYield(units, format.percent(ratio)),
    );
  }
  if (run.stage === "dispatched") steps.push(text.dispatchDone(unitCount(totalUnits(run.dispatched))));
  if (steps.length === 0) return null;

  return (
    <ul aria-label={text.finishedSteps} className="mb-3 max-w-180 px-1 sheet:mb-4 sheet:px-0">
      {steps.map((step, index) => (
        <li key={step} className="flex min-h-9 items-center gap-2">
          <Check aria-hidden="true" className="size-4 shrink-0 stroke-[2.5] text-accent" />
          {step}
          {index === steps.length - 1 && (
            <Button variant="quiet" focusableWhenDisabled disabled={isReopening} onClick={onReopen} className="ml-2">
              <Pencil aria-hidden="true" className="size-4" />
              {text.reopen}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

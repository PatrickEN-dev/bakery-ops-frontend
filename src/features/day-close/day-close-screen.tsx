"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { catalogQuery, productionRunQuery, stockQuery } from "@/api/queries";
import { pickingYield, totalGrams, totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DispatchForm } from "./dispatch-form";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import { RunSummary } from "./run-summary";
import { Step } from "./step";

export function DayCloseScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.dayClose;
  const [{ data: catalog }, { data: run }, { data: stock }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, stockQuery],
  });
  const { stage } = run;
  const currentHeading = useRef<HTMLHeadingElement>(null);
  const shownStage = useRef(stage);
  useEffect(() => {
    if (shownStage.current === stage) return;
    shownStage.current = stage;
    currentHeading.current?.focus();
  }, [stage]);

  const unitCount = (quantities: { units: number }[]) => {
    const units = totalUnits(quantities);
    return messages.unitCount(units, format.units(units));
  };
  function describeProduction() {
    if (run.stage === "open" || run.stage === "picked") return undefined;
    const ratio = pickingYield(run.picked, run.produced, catalog);
    const units = unitCount(run.produced);
    return ratio === null ? units : text.productionDone(units, format.percent(ratio));
  }

  return (
    <>
      <p className="px-4 text-product sheet:px-8">{text.period(format.fullDate(run.productionDate))}</p>
      <ol className="mt-6 max-w-176">
        <Step
          title={text.steps.picking}
          instruction={text.pickingInstruction}
          isCurrent={stage === "open"}
          headingRef={currentHeading}
          result={
            run.stage === "open"
              ? undefined
              : text.pickingDone(format.kilograms(totalGrams(run.picked)))
          }
        >
          <PickingForm
            run={run}
            catalog={catalog}
            balances={stock.balances}
          />
        </Step>
        <Step
          title={text.steps.production}
          instruction={text.productionInstruction}
          isCurrent={stage === "picked"}
          headingRef={currentHeading}
          result={describeProduction()}
        >
          <ProductionForm
            run={run}
            catalog={catalog}
          />
        </Step>
        <Step
          title={text.steps.dispatch}
          instruction={text.dispatchInstruction}
          isCurrent={stage === "produced"}
          headingRef={currentHeading}
          result={run.stage === "dispatched" ? text.dispatchDone(unitCount(run.dispatched)) : undefined}
        >
          {run.stage === "produced" && (
            <DispatchForm
              run={run}
              produced={run.produced}
              catalog={catalog}
            />
          )}
        </Step>
      </ol>
      {run.stage === "dispatched" && <RunSummary run={run} catalog={catalog} headingRef={currentHeading} />}
    </>
  );
}

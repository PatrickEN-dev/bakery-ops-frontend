"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { catalogQuery, productionRunQuery, stockQuery } from "@/api/queries";
import { ScreenIntro } from "@/components/screen";
import { pickingYield, totalGrams, totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DispatchForm } from "./dispatch-form";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import { RunSummary } from "./run-summary";
import { StepList } from "./step-list";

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
  const steps = [
    {
      title: text.steps.picking,
      instruction: text.pickingInstruction,
      result: run.stage === "open" ? undefined : text.pickingDone(format.kilograms(totalGrams(run.picked))),
    },
    {
      title: text.steps.production,
      instruction: text.productionInstruction,
      result: describeProduction(),
    },
    {
      title: text.steps.dispatch,
      instruction: text.dispatchInstruction,
      result: run.stage === "dispatched" ? text.dispatchDone(unitCount(run.dispatched)) : undefined,
    },
  ];

  return (
    <>
      <ScreenIntro>
        {text.period(format.fullDate(run.productionDate))}
      </ScreenIntro>
      <div className="items-start gap-5 wide:grid wide:grid-cols-[13.5rem_minmax(0,1fr)] desk:grid-cols-[17.75rem_minmax(0,1fr)] desk:gap-7">
        <StepList steps={steps} headingRef={currentHeading} />
        {run.stage === "open" && <PickingForm run={run} catalog={catalog} balances={stock.balances} />}
        {run.stage === "picked" && <ProductionForm run={run} catalog={catalog} />}
        {run.stage === "produced" && <DispatchForm run={run} produced={run.produced} catalog={catalog} />}
        {run.stage === "dispatched" && <RunSummary run={run} catalog={catalog} headingRef={currentHeading} />}
      </div>
    </>
  );
}

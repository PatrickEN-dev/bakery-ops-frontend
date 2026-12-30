"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useRef } from "react";
import { catalogQuery, productionRunQuery, stockQuery } from "@/api/queries";
import { pickingYield } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DispatchForm } from "./dispatch-form";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import { RunSummary } from "./run-summary";
import { Step } from "./step";

export function DayCloseScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.dayClose;
  const productionHeading = useRef<HTMLHeadingElement>(null);
  const dispatchHeading = useRef<HTMLHeadingElement>(null);
  const [{ data: catalog }, { data: run }, { data: stock }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, stockQuery],
  });
  const totalUnits = (quantities: { units: number }[]) =>
    format.units(quantities.reduce((total, { units }) => total + units, 0));

  function describeProduction() {
    if (run.stage === "open" || run.stage === "picked") return undefined;
    const ratio = pickingYield(run.picked, run.produced, catalog);
    return text.productionDone(totalUnits(run.produced), format.percent(ratio ?? 0));
  }

  return (
    <>
      <p className="px-4 text-product sheet:px-8">{text.period(format.fullDate(run.productionDate))}</p>
      <ol className="mt-6 max-w-176">
        <Step
          title={text.steps.picking}
          instruction={text.pickingInstruction}
          isCurrent={run.stage === "open"}
          result={
            run.stage === "open"
              ? undefined
              : text.pickingDone(format.kilograms(run.picked.reduce((total, { grams }) => total + grams, 0)))
          }
        >
          <PickingForm
            run={run}
            catalog={catalog}
            balances={stock.balances}
            onConfirmed={() => productionHeading.current?.focus()}
          />
        </Step>
        <Step
          title={text.steps.production}
          instruction={text.productionInstruction}
          isCurrent={run.stage === "picked"}
          result={describeProduction()}
          headingRef={productionHeading}
        >
          <ProductionForm
            run={run}
            catalog={catalog}
            onConfirmed={() => dispatchHeading.current?.focus()}
          />
        </Step>
        <Step
          title={text.steps.dispatch}
          instruction={text.dispatchInstruction}
          isCurrent={run.stage === "produced"}
          result={run.stage === "dispatched" ? text.dispatchDone(totalUnits(run.dispatched)) : undefined}
          headingRef={dispatchHeading}
        >
          {run.stage === "produced" && (
            <DispatchForm
              run={run}
              produced={run.produced}
              catalog={catalog}
              onConfirmed={() => dispatchHeading.current?.focus()}
            />
          )}
        </Step>
      </ol>
      {run.stage === "dispatched" && <RunSummary run={run} catalog={catalog} />}
    </>
  );
}

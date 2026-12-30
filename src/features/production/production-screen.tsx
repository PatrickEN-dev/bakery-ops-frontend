"use client";

import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, productionRunQuery, stockQuery } from "@/api/queries";
import { Answer } from "@/components/answer";
import { Arrival } from "@/components/arrival";
import { focusRefusedField } from "@/components/move-focus";
import { usePanel } from "@/components/side-panel/use-panel";
import { markUnsaved } from "@/components/unsaved-work";
import { WorkArea } from "@/components/work-area";
import type { Catalog } from "@/domain/catalog";
import { NIGHT_STEPS } from "@/domain/night-steps";
import { summarizeRunLosses, type ProductionRun } from "@/domain/production-run";
import type { Stock } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import {
  countedInLastStep,
  hasCountsToConfirm,
  withCounts,
  type CountedNumbers,
  type CountedRow,
} from "./counted-numbers";
import { DispatchEditor } from "./dispatch-editor";
import { DispatchForm } from "./dispatch-form";
import { dispatchLines } from "./dispatch-lines";
import { keepCounts, useCountedNumbers } from "./kept-counts";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import { RunSummary } from "./run-summary";
import { StepList } from "./step-list";
import { WhatToBake } from "./what-to-bake";

const ACCIDENTAL_TAP_MS = 1_000;
const STAGE_BEFORE = { open: null, picked: "open", produced: "picked", dispatched: "produced" } as const;

type ReopenedStage = (typeof STAGE_BEFORE)[ProductionRun["stage"]];

export function ProductionScreen() {
  const { language } = useLocalization();
  const [{ data: catalog }, { data: run }, { data: stock }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, stockQuery],
  });
  return <NightWork key={run.productionDate} catalog={catalog} run={run} stock={stock} />;
}

function NightWork({ catalog, run, stock }: { catalog: Catalog; run: ProductionRun; stock: Stock }) {
  const { messages, format } = useLocalization();
  const text = messages.production;
  const panel = usePanel();
  const title = useRef<HTMLHeadingElement>(null);
  const { productionDate } = run;
  const counted = useCountedNumbers(productionDate);
  const hasUnsavedCounts = hasCountsToConfirm(counted, run.stage);
  const [reopenedStage, setReopenedStage] = useState<ReopenedStage>(null);
  const isNewStep = useIsNew(run.stage);
  const reopen = useMutation({
    mutationFn: (closedRun: ProductionRun) => bakeryApi.reopenLastStep({ productionDate: closedRun.productionDate }),
    onSuccess: (_, closedRun) => {
      keepCounts(closedRun.productionDate, countedInLastStep(closedRun, catalog));
      goToTheStep(STAGE_BEFORE[closedRun.stage]);
    },
  });

  useEffect(() => markUnsaved("production", hasUnsavedCounts), [hasUnsavedCounts]);

  function goToTheStep(reopened: ReopenedStage) {
    if (panel.item !== null) panel.close();
    setReopenedStage(reopened);
    title.current?.focus();
  }

  function finish(step: keyof CountedNumbers) {
    keepCounts(productionDate, { [step]: {} });
    goToTheStep(null);
  }

  function correctLastStep() {
    if (focusRefusedField(title.current?.closest("main") ?? null)) return;
    reopen.mutate(run);
  }

  const saveDispatched = (rows: CountedRow[]) =>
    keepCounts(productionDate, { dispatched: withCounts(counted.dispatched, rows) });

  const describeStage = () => {
    if (run.stage === reopenedStage) return text.reopenedNotes[reopenedStage];
    const shipsEverything =
      run.stage === "dispatched" && summarizeRunLosses(run.produced, run.dispatched).lostUnits === 0;
    return shipsEverything ? text.allShipped : text.notes[run.stage];
  };

  const date = format.fullDate(productionDate);
  const lines = dispatchLines(run.orders, catalog, counted.dispatched);
  const openedCustomer = catalog.customers.find(({ id }) => id === panel.item);
  const openedProduct = catalog.products.find(({ id }) => id === panel.item);

  return (
    <WorkArea
      answer={
        <Answer
          titleRef={title}
          period={run.stage === "dispatched" ? date : text.periodAndStep(date, NIGHT_STEPS.indexOf(run.stage) + 1)}
          note={describeStage()}
        >
          {text.tasks[run.stage]}
        </Answer>
      }
      cards={
        <>
          <StepList run={run} catalog={catalog} isReopening={reopen.isPending} onReopen={correctLastStep} />
          {(run.stage === "open" || run.stage === "picked") && (
            <WhatToBake orders={run.orders} products={catalog.products} />
          )}
        </>
      }
      panel={
        run.stage === "produced" &&
        (openedCustomer ? (
          <DispatchEditor
            key={openedCustomer.id}
            title={openedCustomer.shortName}
            lines={lines.filter(({ order }) => order.customerId === openedCustomer.id)}
            nameOf={({ product }) => product.name}
            onSaved={saveDispatched}
          />
        ) : (
          openedProduct && (
            <DispatchEditor
              key={openedProduct.id}
              title={openedProduct.name}
              lines={lines.filter(({ order }) => order.productId === openedProduct.id)}
              nameOf={({ customer }) => customer.shortName}
              producedUnits={run.produced.find(({ productId }) => productId === openedProduct.id)?.units}
              onSaved={saveDispatched}
            />
          )
        ))
      }
    >
      <Arrival key={run.stage}>
        {run.stage === "open" && (
          <PickingForm
            run={run}
            catalog={catalog}
            balances={stock.balances}
            counted={counted.picked}
            isNewStep={isNewStep}
            onCounted={(picked) => keepCounts(productionDate, { picked })}
            onConfirmed={() => finish("picked")}
          />
        )}
        {run.stage === "picked" && (
          <ProductionForm
            run={run}
            catalog={catalog}
            counted={counted.produced}
            isNewStep={isNewStep}
            onCounted={(produced) => keepCounts(productionDate, { produced })}
            onConfirmed={() => finish("produced")}
          />
        )}
        {run.stage === "produced" && (
          <DispatchForm
            productionDate={productionDate}
            produced={run.produced}
            catalog={catalog}
            lines={lines}
            isNewStep={isNewStep}
            onConfirmed={() => finish("dispatched")}
          />
        )}
        {run.stage === "dispatched" && <RunSummary run={run} catalog={catalog} />}
      </Arrival>
    </WorkArea>
  );
}

function useIsNew(stage: ProductionRun["stage"]): boolean {
  const [seenStage, setSeenStage] = useState(stage);
  useEffect(() => {
    const timer = setTimeout(() => setSeenStage(stage), ACCIDENTAL_TAP_MS);
    return () => clearTimeout(timer);
  }, [stage]);
  return stage !== seenStage;
}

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
import { catalogOfNight, type ProductionRun } from "@/domain/production-run";
import type { Stock } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { ClosedNight } from "./closed-night";
import {
  countedInLastStep,
  hasCountsToConfirm,
  withCounts,
  type CountedNumbers,
  type CountedRow,
} from "./counted-numbers";
import { describeClosedNight } from "./describe-closed-night";
import { DispatchEditor } from "./dispatch-editor";
import { DispatchForm } from "./dispatch-form";
import { dispatchLines } from "./dispatch-lines";
import { keepCounts, useCountedNumbers } from "./kept-counts";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import { StepList } from "./step-list";
import { WhatToMake } from "./what-to-make";

const ACCIDENTAL_TAP_MS = 1_000;
const STAGE_BEFORE = { open: null, picked: "open", produced: "picked", dispatched: "produced" } as const;

type ReopenedStage = (typeof STAGE_BEFORE)[ProductionRun["stage"]];

export function ProductionScreen() {
  const { language } = useLocalization();
  const [{ data: catalog }, { data: run }, { data: stock }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, stockQuery],
  });
  return <NightWork key={run.productionDate} catalog={catalogOfNight(run, catalog)} run={run} stock={stock} />;
}

function NightWork({ catalog, run, stock }: { catalog: Catalog; run: ProductionRun; stock: Stock }) {
  const localization = useLocalization();
  const { messages, format } = localization;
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

  const date = format.fullDate(productionDate);

  if (run.stage === "dispatched") {
    const night = describeClosedNight(localization, run, catalog);
    return (
      <WorkArea
        usesFullWidth
        answer={
          <Answer titleRef={title} period={date} note={night.note}>
            {night.title}
          </Answer>
        }
      >
        <Arrival key={run.stage}>
          <ClosedNight parts={night.parts} isReopening={reopen.isPending} onReopen={correctLastStep} />
        </Arrival>
      </WorkArea>
    );
  }

  const lines = dispatchLines(run.orders, catalog, counted.dispatched);
  const openedCustomer = catalog.customers.find(({ id }) => id === panel.item);
  const openedProduct = catalog.products.find(({ id }) => id === panel.item);

  return (
    <WorkArea
      answer={
        <Answer
          titleRef={title}
          period={text.periodAndStep(date, NIGHT_STEPS.indexOf(run.stage) + 1)}
          note={run.stage === reopenedStage ? text.reopenedNotes[run.stage] : text.notes[run.stage]}
        >
          {text.tasks[run.stage]}
        </Answer>
      }
      cards={
        <>
          <StepList run={run} products={catalog.products} isReopening={reopen.isPending} onReopen={correctLastStep} />
          {(run.stage === "open" || run.stage === "picked") && (
            <WhatToMake orders={run.orders} products={catalog.products} />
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
            products={catalog.products}
            onSaved={saveDispatched}
          />
        ) : (
          openedProduct && (
            <DispatchEditor
              key={openedProduct.id}
              title={openedProduct.name}
              lines={lines.filter(({ order }) => order.productId === openedProduct.id)}
              nameOf={({ customer }) => customer.shortName}
              products={catalog.products}
              produced={run.produced.find(({ productId }) => productId === openedProduct.id)}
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

"use client";

import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, productionRunQuery, stockQuery } from "@/api/queries";
import { Answer } from "@/components/answer";
import { usePanel } from "@/components/side-panel/use-panel";
import { WorkArea } from "@/components/work-area";
import type { Catalog } from "@/domain/catalog";
import type { ProductionRun } from "@/domain/production-run";
import type { Stock } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { countedIn, type CountedNumbers } from "./counted-numbers";
import { DispatchEditor } from "./dispatch-editor";
import { DispatchForm } from "./dispatch-form";
import { dispatchLines, type DispatchedUnits } from "./dispatch-lines";
import { FinishedSteps } from "./finished-steps";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import { RunSummary } from "./run-summary";

const STEPS: ProductionRun["stage"][] = ["open", "picked", "produced"];
const STAGE_BEFORE = { open: null, picked: "open", produced: "picked", dispatched: "produced" } as const;

type ReopenedStage = (typeof STAGE_BEFORE)[ProductionRun["stage"]];

export function DayCloseScreen() {
  const { language } = useLocalization();
  const [{ data: catalog }, { data: run }, { data: stock }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, stockQuery],
  });
  return <DaySteps key={run.productionDate} catalog={catalog} run={run} stock={stock} />;
}

function DaySteps({ catalog, run, stock }: { catalog: Catalog; run: ProductionRun; stock: Stock }) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const { item } = usePanel();
  const title = useRef<HTMLHeadingElement>(null);
  const [counted, setCounted] = useState<CountedNumbers>({ picked: {}, produced: {}, dispatched: {} });
  const [reopenedStage, setReopenedStage] = useState<ReopenedStage>(null);
  const reopen = useMutation({
    mutationFn: ({ productionDate }: ProductionRun) => bakeryApi.reopenLastStep({ productionDate }),
    onSuccess: (_, closedRun) => {
      setCounted((current) => ({ ...current, ...countedIn(closedRun, catalog) }));
      goToTheStep(STAGE_BEFORE[closedRun.stage]);
    },
  });

  function goToTheStep(reopened: ReopenedStage) {
    setReopenedStage(reopened);
    title.current?.focus();
  }

  const goToTheNextStep = () => goToTheStep(null);
  const saveDispatched = (units: DispatchedUnits) =>
    setCounted({ ...counted, dispatched: { ...counted.dispatched, ...units } });

  const date = format.fullDate(run.productionDate);
  const lines = dispatchLines(run.orders, catalog, counted.dispatched);
  const openedCustomer = catalog.customers.find(({ id }) => id === item);
  const openedProduct = catalog.products.find(({ id }) => id === item);

  return (
    <WorkArea
      answer={
        <Answer
          titleRef={title}
          period={run.stage === "dispatched" ? date : text.periodAndStep(date, STEPS.indexOf(run.stage) + 1)}
          note={run.stage === reopenedStage ? text.reopenedNotes[reopenedStage] : text.notes[run.stage]}
        >
          {text.tasks[run.stage]}
        </Answer>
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
      <FinishedSteps run={run} catalog={catalog} isReopening={reopen.isPending} onReopen={() => reopen.mutate(run)} />
      {run.stage === "open" && (
        <PickingForm
          run={run}
          catalog={catalog}
          balances={stock.balances}
          counted={counted.picked}
          onConfirmed={goToTheNextStep}
        />
      )}
      {run.stage === "picked" && (
        <ProductionForm run={run} catalog={catalog} counted={counted.produced} onConfirmed={goToTheNextStep} />
      )}
      {run.stage === "produced" && (
        <DispatchForm
          productionDate={run.productionDate}
          produced={run.produced}
          catalog={catalog}
          lines={lines}
          onConfirmed={goToTheNextStep}
        />
      )}
      {run.stage === "dispatched" && <RunSummary run={run} catalog={catalog} />}
    </WorkArea>
  );
}

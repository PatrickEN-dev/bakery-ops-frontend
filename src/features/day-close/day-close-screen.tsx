"use client";

import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, productionRunQuery, stockQuery } from "@/api/queries";
import { Answer } from "@/components/answer";
import { usePanel } from "@/components/side-panel/use-panel";
import { WorkArea } from "@/components/work-area";
import { orderKey, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DispatchEditor } from "./dispatch-editor";
import { DispatchForm } from "./dispatch-form";
import { dispatchLines, type DispatchedUnits } from "./dispatch-lines";
import { FinishedSteps } from "./finished-steps";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import { RunSummary } from "./run-summary";

const STAGES: ProductionRun["stage"][] = ["open", "picked", "produced"];

export function DayCloseScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.dayClose;
  const { item } = usePanel();
  const [{ data: catalog }, { data: run }, { data: stock }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, stockQuery],
  });
  const title = useRef<HTMLHeadingElement>(null);
  const [reopenedRun, setReopenedRun] = useState<ProductionRun | null>(null);
  const [changedUnits, setChangedUnits] = useState<DispatchedUnits>({});
  const goToTheStep = () => title.current?.focus();
  const reopen = useMutation({
    mutationFn: ({ productionDate }: ProductionRun) => bakeryApi.reopenLastStep({ productionDate }),
    onSuccess: (_, closedRun) => {
      setReopenedRun(closedRun);
      setChangedUnits(
        closedRun.stage === "dispatched"
          ? Object.fromEntries(closedRun.dispatched.map((quantity) => [orderKey(quantity), quantity.units]))
          : {},
      );
      goToTheStep();
    },
  });

  const date = format.fullDate(run.productionDate);
  const lines = dispatchLines(run.orders, catalog, changedUnits);
  const openedCustomer = catalog.customers.find(({ id }) => id === item);
  const openedProduct = catalog.products.find(({ id }) => id === item);

  return (
    <WorkArea
      answer={
        <Answer
          titleRef={title}
          period={run.stage === "dispatched" ? date : text.periodAndStep(date, STAGES.indexOf(run.stage) + 1)}
          note={text.notes[run.stage]}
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
            onSaved={(units) => setChangedUnits({ ...changedUnits, ...units })}
          />
        ) : (
          openedProduct && (
            <DispatchEditor
              key={openedProduct.id}
              title={openedProduct.name}
              lines={lines.filter(({ order }) => order.productId === openedProduct.id)}
              nameOf={({ customer }) => customer.shortName}
              producedUnits={run.produced.find(({ productId }) => productId === openedProduct.id)?.units}
              onSaved={(units) => setChangedUnits({ ...changedUnits, ...units })}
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
          startingFrom={reopenedRun?.stage === "picked" ? reopenedRun.picked : []}
          onConfirmed={goToTheStep}
        />
      )}
      {run.stage === "picked" && (
        <ProductionForm
          run={run}
          catalog={catalog}
          startingFrom={reopenedRun?.stage === "produced" ? reopenedRun.produced : []}
          onConfirmed={goToTheStep}
        />
      )}
      {run.stage === "produced" && (
        <DispatchForm
          productionDate={run.productionDate}
          produced={run.produced}
          catalog={catalog}
          lines={lines}
          onConfirmed={goToTheStep}
        />
      )}
      {run.stage === "dispatched" && <RunSummary run={run} catalog={catalog} />}
    </WorkArea>
  );
}

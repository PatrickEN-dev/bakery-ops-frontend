"use client";

import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, nightFloorQuery, plantQuery, productionRunQuery, stockQuery } from "@/api/queries";
import { Answer } from "@/components/answer";
import { Arrival } from "@/components/arrival";
import { BreadLossEditor } from "@/components/bread-loss-editor";
import type { BreadLossChange } from "@/components/bread-loss-notice";
import { buttonStyles } from "@/components/button";
import { focusRefusedField } from "@/components/move-focus";
import { NEW_ITEM } from "@/components/new-item-button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { usePanel } from "@/components/side-panel/use-panel";
import { markUnsaved } from "@/components/unsaved-work";
import { WorkArea } from "@/components/work-area";
import type { Catalog } from "@/domain/catalog";
import type { NightFloor } from "@/domain/night-floor";
import { NIGHT_STEPS } from "@/domain/night-steps";
import type { Plant } from "@/domain/plant";
import { catalogOfNight, unitsOf, type ProductionRun, type ProductQuantity } from "@/domain/production-run";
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
import { DoughPanel } from "./dough-panel";
import { keepCounts, useCountedNumbers } from "./kept-counts";
import { LostBread } from "./lost-bread";
import { panelItems } from "./panel-items";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import { StepList } from "./step-list";
import { WhatToMake } from "./what-to-make";

const ACCIDENTAL_TAP_MS = 1_000;
const STAGE_BEFORE = { open: null, picked: "open", produced: "picked", dispatched: "produced" } as const;

type ReopenedStage = (typeof STAGE_BEFORE)[ProductionRun["stage"]];

export function ProductionScreen() {
  const { language } = useLocalization();
  const [{ data: catalog }, { data: run }, { data: stock }, { data: plant }, { data: floor }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, stockQuery, plantQuery, nightFloorQuery],
  });
  return (
    <NightWork
      key={run.productionDate}
      catalog={catalogOfNight(run, catalog)}
      run={run}
      stock={stock}
      plant={plant}
      losses={floor.losses}
    />
  );
}

type NightWorkProps = {
  catalog: Catalog;
  run: ProductionRun;
  stock: Stock;
  plant: Plant;
  losses: NightFloor["losses"];
};

function NightWork({ catalog, run, stock, plant, losses }: NightWorkProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.production;
  const panel = usePanel();
  const title = useRef<HTMLHeadingElement>(null);
  const { productionDate } = run;
  const counted = useCountedNumbers(productionDate);
  const hasUnsavedCounts = hasCountsToConfirm(counted, run.stage);
  const [reopenedStage, setReopenedStage] = useState<ReopenedStage>(null);
  const [lastLossChange, setLastLossChange] = useState<BreadLossChange | null>(null);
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
    setLastLossChange(null);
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

  function findPanel() {
    if (run.stage === "produced") return findDispatchPanel(run.produced);
    const kneaded = catalog.products.find((product) => panelItems.dough(product) === panel.item);
    const units = kneaded ? unitsOf(run.orders, kneaded.id) : 0;
    if (kneaded && units > 0) {
      return (
        <DoughPanel key={kneaded.id} product={kneaded} units={units} ingredients={catalog.ingredients} plant={plant} />
      );
    }
    const openedLoss = losses.find(({ id }) => id === panel.item) ?? null;
    if (run.stage !== "picked" || (!openedLoss && panel.item !== NEW_ITEM)) return null;
    return (
      <BreadLossEditor
        key={panel.item}
        loss={openedLoss}
        onSaved={(before, after) => setLastLossChange({ before, after })}
      />
    );
  }

  function findDispatchPanel(produced: ProductQuantity[]) {
    const customer = catalog.customers.find(({ id }) => id === panel.item);
    if (customer) {
      return (
        <DispatchEditor
          key={customer.id}
          title={customer.shortName}
          lines={lines.filter(({ order }) => order.customerId === customer.id)}
          nameOf={({ product }) => product.name}
          products={catalog.products}
          onSaved={saveDispatched}
        />
      );
    }
    const product = catalog.products.find(({ id }) => id === panel.item);
    if (!product) return null;
    return (
      <DispatchEditor
        key={product.id}
        title={product.name}
        lines={lines.filter(({ order }) => order.productId === product.id)}
        nameOf={({ customer: { shortName } }) => shortName}
        products={catalog.products}
        produced={produced.find(({ productId }) => productId === product.id)}
        onSaved={saveDispatched}
      />
    );
  }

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
            <WhatToMake orders={run.orders} products={catalog.products} plant={plant} />
          )}
        </>
      }
      panel={findPanel()}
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
          <>
            <LostBread
              losses={losses}
              products={catalog.products}
              lastChange={lastLossChange}
              onUndone={() => setLastLossChange(null)}
            />
            <ProductionForm
              run={run}
              catalog={catalog}
              losses={losses}
              counted={counted.produced}
              isNewStep={isNewStep}
              onCounted={(produced) => keepCounts(productionDate, { produced })}
              onConfirmed={() => finish("produced")}
            />
            <GuardedLink
              href={`/${language}/production/delivery-notes`}
              className={`${buttonStyles.link} mt-2 px-1 sheet:px-0`}
            >
              {messages.shopFloor.routes.notes}
            </GuardedLink>
          </>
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

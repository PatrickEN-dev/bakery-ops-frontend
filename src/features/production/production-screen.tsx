"use client";

import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import {
  catalogQuery,
  nightFloorQuery,
  pastNightsQuery,
  plantQuery,
  productionRunQuery,
  stockQuery,
} from "@/api/queries";
import { Answer } from "@/components/answer";
import { Arrival } from "@/components/arrival";
import type { BreadLossChange } from "@/components/bread-loss-notice";
import { buttonStyles } from "@/components/button";
import { focusRefusedField } from "@/components/move-focus";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice } from "@/components/undo-notice";
import { markUnsaved } from "@/components/unsaved-work";
import { useNow } from "@/components/use-now";
import { WorkArea } from "@/components/work-area";
import { blockedBread, nightsOnRecord } from "@/domain/blocked-bread";
import { cartsOnTheFloor } from "@/domain/carts-on-the-floor";
import type { Catalog } from "@/domain/catalog";
import { routesWithStops, shipment } from "@/domain/delivery-note";
import { deliveriesUnderWay, departureOf, routesNotSeenLeaving } from "@/domain/departure";
import { doughPlan, type PlannedDough } from "@/domain/dough-plan";
import { USUAL_LEFT_OVER_DESTINATION, type NightFloor } from "@/domain/night-floor";
import { nightStart } from "@/domain/night-start";
import { NIGHT_STEPS, signerOf, writtenRacks } from "@/domain/night-steps";
import { ovenProgram, type OvenProgram } from "@/domain/oven-program";
import type { PastNight } from "@/domain/past-night";
import type { Plant } from "@/domain/plant";
import { catalogOfNight, type ProductionRun } from "@/domain/production-run";
import type { Stock } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { ClosedNight } from "./closed-night";
import { countedInLastStep, hasCountsToConfirm, withCounts, type CountedNumbers } from "./counted-numbers";
import { describeClosedNight } from "./describe-closed-night";
import { DispatchForm } from "./dispatch-form";
import { dispatchLines } from "./dispatch-lines";
import { findPanel, type DoughNotice } from "./find-panel";
import { keepCounts, useCountedNumbers } from "./kept-counts";
import { LaterDepartures } from "./later-departures";
import { LostBread } from "./lost-bread";
import { NightSheet } from "./night-sheet";
import type { Notice } from "@/components/notice";
import { PickingForm } from "./picking-form";
import { ProductionForm } from "./production-form";
import type { DepartureChange, DepartureLog } from "./route-departure";
import { StepList } from "./step-list";
import { WhatToMake } from "./what-to-make";

const ACCIDENTAL_TAP_MS = 1_000;
const STAGE_BEFORE = { open: null, picked: "open", produced: "picked", dispatched: "produced" } as const;

const isBeingMade = ({ stage }: ProductionRun) => stage === "open" || stage === "picked";

type ReopenedStage = (typeof STAGE_BEFORE)[ProductionRun["stage"]];

export function ProductionScreen() {
  const { language } = useLocalization();
  const [{ data: catalog }, { data: run }, { data: stock }, { data: plant }, { data: floor }, { data: nights }] =
    useSuspenseQueries({
      queries: [catalogQuery(language), productionRunQuery, stockQuery, plantQuery, nightFloorQuery, pastNightsQuery],
    });
  const nightCatalog = catalogOfNight(run, catalog);
  const program = ovenProgram(run, nightCatalog.products, plant);
  const doughs = doughPlan(program.carts, nightCatalog.products, plant);
  return (
    <>
      {isBeingMade(run) && <NightSheet run={run} catalog={nightCatalog} plant={plant} doughs={doughs} />}
      <div className={isBeingMade(run) ? "print:hidden" : undefined}>
        <NightWork
          key={run.productionDate}
          catalog={nightCatalog}
          run={run}
          stock={stock}
          plant={plant}
          floor={floor}
          nights={nights}
          program={program}
          doughs={doughs}
        />
      </div>
    </>
  );
}

type NightWorkProps = {
  catalog: Catalog;
  run: ProductionRun;
  stock: Stock;
  plant: Plant;
  floor: NightFloor;
  nights: PastNight[];
  program: OvenProgram;
  doughs: PlannedDough[];
};

function NightWork({ catalog, run, stock, plant, floor, nights, program, doughs }: NightWorkProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.production;
  const panel = usePanel();
  const now = useNow();
  const title = useRef<HTMLHeadingElement>(null);
  const { productionDate } = run;
  const counted = useCountedNumbers(productionDate);
  const hasUnsavedCounts = hasCountsToConfirm(counted, run.stage);
  const [reopenedStage, setReopenedStage] = useState<ReopenedStage>(null);
  const [leftOverDestination, setLeftOverDestination] = useState(USUAL_LEFT_OVER_DESTINATION);
  const [lastLossChange, setLastLossChange] = useState<BreadLossChange | null>(null);
  const [lastDeparture, setLastDeparture] = useState<DepartureChange | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [doughNotice, setDoughNotice] = useState<DoughNotice | null>(null);
  const isNewStep = useIsNew(run.stage);
  const reopen = useMutation({
    mutationFn: (closedRun: ProductionRun) => bakeryApi.reopenLastStep({ productionDate: closedRun.productionDate }),
    onSuccess: (_, closedRun) => {
      keepCounts(closedRun.productionDate, countedInLastStep(closedRun, catalog));
      if (closedRun.stage === "dispatched" && closedRun.leftOverDestination) {
        setLeftOverDestination(closedRun.leftOverDestination);
      }
      goToTheStep(STAGE_BEFORE[closedRun.stage]);
    },
  });

  useEffect(() => markUnsaved("production", hasUnsavedCounts), [hasUnsavedCounts]);

  function goToTheStep(reopened: ReopenedStage) {
    if (panel.item !== null) panel.close();
    setReopenedStage(reopened);
    setLastLossChange(null);
    setLastDeparture(null);
    setNotice(null);
    setDoughNotice(null);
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

  const date = format.fullDate(productionDate);
  const lines = dispatchLines(run.orders, catalog, counted.dispatched);
  const { carts } = program;
  const logOf = (night: Pick<PastNight, "floor" | "plant"> & { run: ProductionRun }): DepartureLog => ({
    productionDate: night.run.productionDate,
    deliveryDates: night.run.deliveryDates,
    underWay: deliveriesUnderWay(night.run.deliveryDates, now),
    routes: night.plant.routes,
    departures: night.floor.departures,
    lastChange: lastDeparture,
    onChanged: setLastDeparture,
  });
  const log = logOf({ run, floor, plant });
  const nightBefore = nights.findLast((night) => night.run.productionDate < productionDate);
  const logBefore = nightBefore && logOf(nightBefore);
  const openedPanel = findPanel({
    item: panel.item,
    localization,
    run,
    catalog,
    plant,
    floor,
    carts,
    doughs,
    doughNotice,
    lines,
    blocked: blockedBread(nightsOnRecord({ run, floor, plant }, nights), catalog.products),
    logs: logBefore ? [log, logBefore] : [log],
    onDispatched: (rows) => keepCounts(productionDate, { dispatched: withCounts(counted.dispatched, rows) }),
    onLossSaved: setLastLossChange,
    onDoughChanged: setDoughNotice,
    onDecided: setNotice,
  });
  const decision = (
    <div className="has-[p]:mb-3">
      <UndoNotice text={notice?.text ?? null} onUndo={async () => notice?.undo()} onUndone={() => setNotice(null)} />
    </div>
  );

  if (run.stage === "dispatched") {
    const night = describeClosedNight(localization, run, catalog, writtenRacks(cartsOnTheFloor(carts, floor, plant)));
    const signer = signerOf(floor, "produced");
    return (
      <WorkArea
        usesFullWidth
        answer={
          <Answer
            titleRef={title}
            period={signer ? messages.shopFloor.nightRecords.signature.closedBy(date, signer) : date}
            note={night.note}
          >
            {night.title}
          </Answer>
        }
        panel={openedPanel}
      >
        {decision}
        <Arrival key={run.stage}>
          <ClosedNight
            parts={night.parts}
            routes={routesWithStops(plant, run.dispatched)}
            log={log}
            cleaning={floor.cleaning}
            isReopening={reopen.isPending}
            onReopen={correctLastStep}
          />
        </Arrival>
      </WorkArea>
    );
  }

  const routesOfTonight = routesWithStops(plant, shipment(run, {}));
  const showsDepartures = log.underWay.some(
    (day) =>
      routesNotSeenLeaving(routesOfTonight, floor.departures, day, now).length > 0 ||
      routesOfTonight.some(({ id }) => departureOf(floor.departures, id, day) !== null),
  );
  const start = nightStart(program, catalog.products, plant);
  const lostBread = (
    <LostBread
      losses={floor.losses}
      products={catalog.products}
      isCounted={run.stage === "produced"}
      lastChange={lastLossChange}
      onUndone={() => setLastLossChange(null)}
    />
  );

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
          <StepList
            run={run}
            floor={floor}
            products={catalog.products}
            isReopening={reopen.isPending}
            onReopen={correctLastStep}
          />
          {isBeingMade(run) && (
            <WhatToMake
              orders={run.orders}
              products={catalog.products}
              plant={plant}
              doughs={doughs}
              records={floor.doughs}
            />
          )}
        </>
      }
      panel={openedPanel}
    >
      {decision}
      <Arrival key={run.stage}>
        {run.stage === "open" && (
          <PickingForm
            run={run}
            catalog={catalog}
            balances={stock.balances}
            start={start && messages.doughRoom.start(format.time(start.firstDoughAt), format.time(program.startsAt))}
            counted={counted.picked}
            isNewStep={isNewStep}
            onCounted={(picked) => keepCounts(productionDate, { picked })}
            onConfirmed={() => finish("picked")}
          />
        )}
        {run.stage === "picked" && (
          <>
            {showsDepartures && (
              <LaterDepartures
                title={messages.shopFloor.nightRecords.departure.list}
                routes={routesOfTonight}
                log={log}
                keepsWritten
                className="mb-5"
              />
            )}
            {lostBread}
            <ProductionForm
              run={run}
              catalog={catalog}
              floor={floor}
              carts={carts}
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
            log={log}
            produced={run.produced}
            catalog={catalog}
            lines={lines}
            lostBread={lostBread}
            destination={leftOverDestination}
            onDestination={setLeftOverDestination}
            isNewStep={isNewStep}
            onConfirmed={() => finish("dispatched")}
          />
        )}
      </Arrival>
      {isBeingMade(run) && nightBefore && logBefore && (
        <LaterDepartures
          title={messages.doughRoom.departuresOf(format.weekdayInSentence(logBefore.productionDate))}
          routes={routesWithStops(nightBefore.plant, nightBefore.run.dispatched)}
          log={{ ...logBefore, underWay: logBefore.underWay.slice(1) }}
          className="mt-6"
        />
      )}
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

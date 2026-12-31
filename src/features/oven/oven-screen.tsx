"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, nightFloorQuery, plantQuery, productionRunQuery } from "@/api/queries";
import { Answer } from "@/components/answer";
import { BreadLossEditor } from "@/components/bread-loss-editor";
import { Button } from "@/components/button";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice } from "@/components/undo-notice";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { useNow } from "@/components/use-now";
import { WorkArea } from "@/components/work-area";
import { minutesAfterMidnightOf } from "@/domain/calendar";
import { cartPassedOver, cartsOnTheFloor, isInTheCold, type CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { findById } from "@/domain/catalog";
import { doughRecordOf } from "@/domain/dough";
import { doughOfCart, doughPlan } from "@/domain/dough-plan";
import { isNightWorking, openStops, type BreadLoss } from "@/domain/night-floor";
import { ovenProgram } from "@/domain/oven-program";
import { catalogOfNight } from "@/domain/production-run";
import { placesStillWorking } from "@/domain/stop-places";
import { UPKEEP_TASKS } from "@/domain/upkeep";
import { describeLoss } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";
import { CapacityCard } from "./capacity-card";
import { CapacityPanel } from "./capacity-panel";
import { CartFacts } from "./cart-facts";
import { CartList } from "./cart-list";
import { CartStepForm } from "./cart-step-form";
import { describeOven } from "./describe-oven";
import { FloorLines } from "./floor-lines";
import type { Notice } from "@/components/notice";
import { panelItems } from "./panel-items";
import { PastStops } from "./past-stops";
import { PlantCard } from "./plant-card";
import { PlantEditor } from "./plant-editor";
import { RackSheets } from "./rack-sheets";
import { RoomsPanel } from "./rooms-panel";
import { StageStrip } from "./stage-strip";
import { StopCard } from "./stop-card";
import { NewStop, StopEditor } from "./stop-panels";
import { UpkeepCard } from "./upkeep-card";
import { UpkeepPanel } from "./upkeep-panel";

export function OvenScreen() {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const { oven: text, stop: stopText, loss: lossText } = messages.shopFloor;
  const { rooms: roomsText, cart: cartText } = messages.ovenFloor;
  const { item, triggerFor } = usePanel();
  const isSheetLayout = useSheetLayout();
  const [{ data: catalog }, { data: run }, { data: plant }, { data: floor }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, plantQuery, nightFloorQuery],
  });
  const moment = useNow();
  const [notice, setNotice] = useState<Notice | null>(null);

  const { productionDate } = run;
  const nightCatalog = catalogOfNight(run, catalog);
  const { products } = nightCatalog;
  const now = minutesAfterMidnightOf(productionDate, moment);
  const program = ovenProgram(run, products, plant, floor, now);
  const carts = cartsOnTheFloor(program.carts, floor, plant, now);
  const isWorking = isNightWorking(run);
  const isBaking = run.stage === "picked";
  const stops = isWorking ? openStops(floor) : [];
  const pastStops = isWorking
    ? floor.stops
        .filter(({ minutes }) => minutes !== null)
        .toSorted((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))
    : [];
  const answer = describeOven(localization, { run, products, program, carts, plant, floor, now });

  function showLoss(before: BreadLoss | null, after: BreadLoss | null) {
    const loss = after ?? before;
    if (!loss) return;
    const described = describeLoss(localization, loss.cause, [loss], products);
    setNotice({
      text: after ? lossText.saved(described) : lossText.removed(described),
      undo: () => bakeryApi.saveBreadLoss({ productionDate, before: after, after: before }),
    });
  }

  function showCart(entry: CartOnTheFloor) {
    const { cart, status, remainingUnits } = entry;
    const product = findById(products, cart.productId);
    const dough = doughOfCart(doughPlan(program.carts, products, plant), cart.number);
    const measured = dough ? doughRecordOf(floor.doughs, dough) : null;
    const heading = {
      title: text.cart(cart.number),
      description: text.units(product.name, format.units(remainingUnits)),
    };
    const facts = (
      <CartFacts
        entry={entry}
        carts={carts}
        product={product}
        dough={dough}
        run={run}
        catalog={nightCatalog}
        plant={plant}
        onUndone={() => setNotice(null)}
      />
    );
    return isWorking && status.next ? (
      <CartStepForm
        key={item}
        {...heading}
        entry={entry}
        step={status.next}
        canLeaveTheCold={isBaking && isInTheCold(entry)}
        passedOver={cartPassedOver(carts, entry)}
        measuredDough={
          measured ? { celsius: measured.celsius, note: cartText.doughMeasured(format.timeOf(measured.at)) } : undefined
        }
        productionDate={productionDate}
        onSaved={setNotice}
      >
        {facts}
      </CartStepForm>
    ) : (
      <SidePanel key={item} {...heading}>
        <PanelBody isReadOnly>{facts}</PanelBody>
      </SidePanel>
    );
  }

  function findPanel() {
    const customerToPlace = catalog.customers.find(({ id }) => panelItems.routeOf(id) === item)?.id ?? null;
    if (item === panelItems.plant || customerToPlace) {
      return <PlantEditor key={item} customerToPlace={customerToPlace} />;
    }
    if (item === panelItems.capacity) return <CapacityPanel />;
    const upkeepTask = UPKEEP_TASKS.find((task) => panelItems.upkeep(task) === item);
    if (upkeepTask) return <UpkeepPanel key={item} task={upkeepTask} />;
    const opened = carts.find(({ cart }) => panelItems.cart(cart.number) === item);
    if (opened) return showCart(opened);
    if (!isWorking) return null;
    if (item === panelItems.stop) return <NewStop floor={floor} plant={plant} onChanged={setNotice} />;
    if (item === panelItems.rooms) return <RoomsPanel floor={floor} onSaved={setNotice} />;
    const openedStop = floor.stops.find(({ id }) => panelItems.pastStop(id) === item);
    if (openedStop) {
      return (
        <StopEditor key={item} stop={openedStop} plant={plant} productionDate={productionDate} onChanged={setNotice} />
      );
    }
    const losing = carts.find(({ cart }) => panelItems.lossOfCart(cart.number) === item);
    return losing && isBaking && <BreadLossEditor key={item} loss={null} cart={losing.cart} onSaved={showLoss} />;
  }

  const stopCard = stops.length > 0 && <StopCard stops={stops} plant={plant} />;
  const otherCards = (
    <>
      {pastStops.length > 0 && <PastStops stops={pastStops} plant={plant} />}
      <div className="grid gap-1.5">
        <PlantCard />
        <CapacityCard />
        <UpkeepCard />
      </div>
    </>
  );

  return (
    <WorkArea
      answer={
        <Answer
          period={answer.period}
          note={answer.note}
          action={
            isWorking &&
            carts.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {placesStillWorking(plant, floor).length > 0 && (
                  <Button variant="secondary" {...triggerFor(panelItems.stop)}>
                    {stopText.report}
                  </Button>
                )}
                <Button variant="quiet" {...triggerFor(panelItems.rooms)}>
                  {roomsText.report}
                </Button>
              </div>
            )
          }
        >
          {answer.title}
        </Answer>
      }
      cards={
        isSheetLayout ? (
          <>
            {stopCard}
            {otherCards}
          </>
        ) : (
          stopCard
        )
      }
      panel={findPanel()}
    >
      <div className="has-[p]:mb-3">
        <UndoNotice text={notice?.text ?? null} onUndo={async () => notice?.undo()} onUndone={() => setNotice(null)} />
      </div>
      {isWorking && (
        <FloorLines
          carts={carts}
          floor={floor}
          plant={plant}
          now={now}
          isBaking={isBaking}
          lateRoutes={answer.lateRoutes ?? []}
          onSaved={setNotice}
        />
      )}
      {isBaking && <StageStrip carts={carts} />}
      {carts.length > 0 && (
        <CartList carts={carts} products={products} plant={plant} now={now} isWorking={isWorking} isBaking={isBaking} />
      )}
      {isBaking && carts.length > 0 && (
        <div className="mt-3 px-1 sheet:px-0">
          <p className="text-soft">{text.optional}</p>
          <RackSheets carts={carts} products={products} plant={plant} productionDate={productionDate} />
        </div>
      )}
      {!isSheetLayout && <div className="mt-6 grid gap-6 empty:hidden">{otherCards}</div>}
    </WorkArea>
  );
}

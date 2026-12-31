"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, nightFloorQuery, plantQuery, productionRunQuery } from "@/api/queries";
import { ActionCard } from "@/components/action-card";
import { Answer } from "@/components/answer";
import { BreadLossEditor } from "@/components/bread-loss-editor";
import { Button } from "@/components/button";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice } from "@/components/undo-notice";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { WorkArea } from "@/components/work-area";
import { findById } from "@/domain/catalog";
import { isNightWorking, openStop, stoppedMinutes, type BreadLoss } from "@/domain/night-floor";
import { ovenProgram } from "@/domain/oven-program";
import { catalogOfNight } from "@/domain/production-run";
import { describeLoss } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";
import { CartFacts } from "./cart-facts";
import { CartList } from "./cart-list";
import { CartStepForm } from "./cart-step-form";
import { cartsOnTheFloor, type CartOnTheFloor } from "./carts-on-the-floor";
import { describeOven } from "./describe-oven";
import type { Notice } from "./notice";
import { panelItems } from "./panel-items";
import { PastStops } from "./past-stops";
import { PlantCard } from "./plant-card";
import { PlantEditor } from "./plant-editor";
import { NewStop, StopEditor } from "./stop-panels";

export function OvenScreen() {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const { oven: text, stop: stopText, loss: lossText } = messages.shopFloor;
  const { item, triggerFor } = usePanel();
  const isSheetLayout = useSheetLayout();
  const [{ data: catalog }, { data: run }, { data: plant }, { data: floor }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, plantQuery, nightFloorQuery],
  });
  const [notice, setNotice] = useState<Notice | null>(null);

  const { productionDate } = run;
  const nightCatalog = catalogOfNight(run, catalog);
  const { products } = nightCatalog;
  const program = ovenProgram(run, products, plant, stoppedMinutes(floor));
  const carts = cartsOnTheFloor(program.carts, floor);
  const isWorking = isNightWorking(run);
  const stop = isWorking ? openStop(floor) : null;
  const pastStops = isWorking ? floor.stops.filter(({ minutes }) => minutes !== null) : [];
  const answer = describeOven(localization, run, program, carts, plant, floor);
  const endsAt = Math.max(...carts.map(({ cart }) => cart.outAt));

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
    const heading = {
      title: text.cart(cart.number),
      description: text.units(product.name, format.units(remainingUnits)),
    };
    const facts = (
      <CartFacts
        entry={entry}
        product={product}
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
    if (item === "plant") return <PlantEditor />;
    const opened = carts.find(({ cart }) => panelItems.cart(cart.number) === item);
    if (opened) return showCart(opened);
    if (!isWorking) return null;
    if (item === panelItems.stop && !stop) return <NewStop productionDate={productionDate} onChanged={setNotice} />;
    const openedStop = item === panelItems.stop ? stop : pastStops.find(({ id }) => panelItems.pastStop(id) === item);
    if (openedStop) {
      return <StopEditor key={item} stop={openedStop} productionDate={productionDate} onChanged={setNotice} />;
    }
    const losing = carts.find(({ cart }) => panelItems.lossOfCart(cart.number) === item);
    return (
      losing &&
      run.stage === "picked" && <BreadLossEditor key={item} loss={null} cart={losing.cart} onSaved={showLoss} />
    );
  }

  const stopCard = stop && (
    <ActionCard title={stopText.causes[stop.cause]}>
      <Button variant="onAction" {...triggerFor(panelItems.stop)}>
        {stopText.back}
      </Button>
    </ActionCard>
  );
  const otherCards = (
    <>
      {pastStops.length > 0 && <PastStops stops={pastStops} />}
      <PlantCard />
    </>
  );

  return (
    <WorkArea
      answer={
        <Answer
          period={carts.length > 0 && text.period(carts.length, format.time(endsAt))}
          note={answer.note}
          action={
            isWorking &&
            !stop &&
            carts.length > 0 && (
              <Button variant="secondary" {...triggerFor(panelItems.stop)}>
                {stopText.report}
              </Button>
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
      {carts.length > 0 && <CartList carts={carts} products={products} plant={plant} isWorking={isWorking} />}
      {isWorking && carts.length > 0 && <p className="mt-3 px-1 text-soft sheet:px-0">{text.optional}</p>}
      {!isSheetLayout && <div className="mt-6 grid gap-6 empty:hidden">{otherCards}</div>}
    </WorkArea>
  );
}

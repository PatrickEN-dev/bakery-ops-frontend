"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { Button } from "@/components/button";
import { NEW_ITEM } from "@/components/new-item-button";
import { SavedCatalogNotice, type SavedCatalogChange } from "@/components/saved-catalog-notice";
import { usePanel } from "@/components/side-panel/use-panel";
import { SpreadsheetLink } from "@/components/spreadsheet-link";
import { UndoNotice } from "@/components/undo-notice";
import { WorkArea } from "@/components/work-area";
import { addDays } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { stockValueCents } from "@/domain/costing";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { hasOldPrice } from "@/domain/price-age";
import { ingredientNeeds, lateArrivals, missingToPick, suggestPurchases, weekValue } from "@/domain/purchasing";
import { canUndoReceipt } from "@/domain/receiving";
import type { OpenPurchase } from "@/domain/stock";
import { describeShortNight, describeSuggestedPurchases, packsInSentence } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import { ArrivalEditor } from "./arrival-editor";
import { describeReceipt } from "./describe-arrival";
import { IngredientEditor } from "./ingredient-editor";
import { LotPanel } from "./lot-panel";
import { MovementsPanel } from "./movements-panel";
import { NewIngredientEditor } from "./new-ingredient-editor";
import { OldPricesEditor } from "./old-prices-editor";
import { OnTheWay } from "./on-the-way";
import { OtherPurchaseEditor } from "./other-purchase-editor";
import { panelItems } from "./panel-items";
import { PurchaseCard } from "./purchase-card";
import { PurchaseEditor } from "./purchase-editor";
import { StockList } from "./stock-list";

type Notice =
  | { kind: "saved"; change: SavedCatalogChange }
  | { kind: "placed"; purchaseId: string }
  | { kind: "cancelled"; purchaseId: string }
  | { kind: "received"; purchaseId: string };

export function InventoryScreen() {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { item, triggerFor } = usePanel();
  const forecast = useForecast();
  const { catalog, run, stock } = forecast;
  const needs = ingredientNeeds(forecast);
  const [notice, setNotice] = useState<Notice | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const { productionDate } = run;
  const oldPrices = catalog.ingredients.filter((ingredient) => hasOldPrice(ingredient, productionDate));
  const created =
    notice?.kind === "saved" ? notice.change.change.ingredients?.find(({ before }) => before === null) : undefined;

  const purchases = suggestPurchases(needs, forecast);
  const missingTonight = missingToPick(forecast);
  const describeStock = () => {
    const { neededCents, coveredCents } = weekValue(needs);
    const needed = format.wholePrice(neededCents);
    const note =
      purchases.length > 0 ? text.weekIsShort(needed, format.wholePrice(coveredCents)) : text.weekIsCovered(needed);
    if (missingTonight.length > 0) {
      const isOnTheWay = missingTonight.every(
        ({ id }) => needs.find(({ ingredient }) => ingredient.id === id)?.packsToBuy === 0,
      );
      return {
        title: describeShortNight(localization, missingTonight, run.productionDate),
        note: isOnTheWay ? text.waitingForPurchase : note,
      };
    }
    const [late] = lateArrivals(needs, run);
    if (late) {
      const title = describeShortNight(localization, late.ingredients, late.productionDate);
      return { title, note: text.waitingForPurchase };
    }
    if (purchases.length > 0) return { title: describeSuggestedPurchases(localization, purchases), note };
    return { title: text.nothingToBuy, note };
  };
  const answer = describeStock();

  const describePurchase = ({ items }: OpenPurchase) =>
    packsInSentence(
      localization,
      items.map(({ ingredientId, packs }) => ({ ingredient: findById(catalog.ingredients, ingredientId), packs })),
    );

  const describePurchaseChange = () => {
    if (notice?.kind === "cancelled") return text.cancelled;
    if (notice?.kind === "placed") {
      const placed = stock.openPurchases.find(({ id }) => id === notice.purchaseId);
      return placed ? text.placed(describePurchase(placed)) : null;
    }
    if (notice?.kind === "received") {
      const receipt = stock.receipts.findLast(({ purchase }) => purchase.id === notice.purchaseId);
      const canUndo = receipt && canUndoReceipt(receipt, stock, catalog.ingredients);
      return canUndo ? describeReceipt(localization, receipt, catalog.ingredients) : null;
    }
    return null;
  };

  async function undoPurchaseChange() {
    if (notice?.kind === "placed") await bakeryApi.cancelPurchase(notice.purchaseId);
    if (notice?.kind === "cancelled") await bakeryApi.restorePurchase(notice.purchaseId);
    if (notice?.kind === "received") await bakeryApi.undoReceipt(notice.purchaseId);
  }

  function showPlaced(purchaseId: string) {
    setNotice({ kind: "placed", purchaseId });
  }

  function showSaved(change: SavedCatalogChange) {
    setNotice({ kind: "saved", change });
  }

  function findPanel() {
    if (item === NEW_ITEM) return <NewIngredientEditor key={item} catalog={catalog} run={run} onSaved={showSaved} />;
    if (item === panelItems.otherPurchase)
      return <OtherPurchaseEditor key={item} catalog={catalog} productionDate={productionDate} onPlaced={showPlaced} />;
    if (item === panelItems.oldPrices && oldPrices.length > 0)
      return <OldPricesEditor key={item} ingredients={oldPrices} productionDate={productionDate} onSaved={showSaved} />;
    const purchase = purchases.find(({ supplier }) => panelItems.purchase(supplier) === item);
    if (purchase) return <PurchaseEditor key={item} purchase={purchase} onPlaced={showPlaced} />;
    const arriving = stock.openPurchases.find((open) => panelItems.arrival(open) === item);
    if (arriving)
      return (
        <ArrivalEditor
          key={item}
          purchase={arriving}
          catalog={catalog}
          today={run.productionDate}
          onReceived={() => setNotice({ kind: "received", purchaseId: arriving.id })}
          onCancelled={() => setNotice({ kind: "cancelled", purchaseId: arriving.id })}
        />
      );
    const lot = stock.lots.find((one) => panelItems.lot(one) === item);
    if (lot) return <LotPanel key={item} lot={lot} catalog={catalog} run={run} />;
    const need = needs.find(({ ingredient }) => ingredient.id === item);
    if (need) return <IngredientEditor key={item} savedNeed={need} forecast={forecast} onSaved={showSaved} />;
    return item === panelItems.movements && <MovementsPanel catalog={catalog} movements={stock.movements} />;
  }

  return (
    <WorkArea
      answer={
        <Answer
          titleRef={title}
          period={text.period(format.fullDate(addDays(run.productionDate, PLANNED_DELIVERY_DAYS)))}
          note={answer.note}
        >
          {answer.title}
        </Answer>
      }
      cards={
        <>
          {purchases.map((purchase, index) => (
            <PurchaseCard
              key={purchase.supplier.id}
              purchase={purchase}
              isMain={index === 0}
              onPlaced={(purchaseId) => {
                showPlaced(purchaseId);
                title.current?.focus();
              }}
            />
          ))}
          {stock.openPurchases.length > 0 && (
            <OnTheWay productionDate={run.productionDate} purchases={stock.openPurchases} describe={describePurchase} />
          )}
          <Button variant="quiet" {...triggerFor(panelItems.otherPurchase)} className="justify-self-start px-1">
            <Plus aria-hidden="true" className="size-4.5" />
            {messages.storeroom.otherPurchase.open}
          </Button>
          <SavedCatalogNotice
            use={forecast}
            saved={notice?.kind === "saved" ? notice.change : null}
            isReplaced={notice !== null}
            onUndone={() => setNotice(null)}
          />
          <UndoNotice
            text={describePurchaseChange()}
            isReplaced={notice !== null}
            onUndo={undoPurchaseChange}
            onUndone={() => setNotice(null)}
          />
        </>
      }
      panel={findPanel()}
    >
      <StockList needs={needs} createdId={created?.after?.id} />
      <p className="mt-1 px-1 text-soft sheet:px-0">
        {messages.storeroom.stockValue(format.wholePrice(stockValueCents(stock.balances, catalog.ingredients)))}
      </p>
      {oldPrices.length > 0 && (
        <Button variant="quiet" {...triggerFor(panelItems.oldPrices)} className="px-1 sheet:px-0">
          {messages.storeroom.prices.old(oldPrices.length)}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      )}
      <SpreadsheetLink>{text.importCount}</SpreadsheetLink>
    </WorkArea>
  );
}

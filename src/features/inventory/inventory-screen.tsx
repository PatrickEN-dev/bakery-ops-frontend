"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { usePanel } from "@/components/side-panel/use-panel";
import { SavedChangeNotice, type SavedChange } from "@/components/saved-change-notice";
import { UndoNotice } from "@/components/undo-notice";
import { WorkArea } from "@/components/work-area";
import { addDays } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { ingredientNeeds, stockCoverage } from "@/domain/purchasing";
import type { OpenPurchase } from "@/domain/stock";
import { ingredientsInSentence } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import { ArrivalEditor } from "./arrival-editor";
import { IngredientEditor } from "./ingredient-editor";
import { MovementsPanel } from "./movements-panel";
import { OnTheWay } from "./on-the-way";
import { panelItems } from "./panel-items";
import { PurchaseCard } from "./purchase-card";
import { PurchaseEditor } from "./purchase-editor";
import { StockList } from "./stock-list";

export function InventoryScreen() {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { item } = usePanel();
  const forecast = useForecast();
  const { catalog, run, stock } = forecast;
  const needs = ingredientNeeds(forecast);
  const [lastCount, setLastCount] = useState<SavedChange | null>(null);
  const [cancelledId, setCancelledId] = useState<string | null>(null);
  const cancelPurchase = useMutation({
    mutationFn: ({ id }: OpenPurchase) => bakeryApi.cancelPurchase(id),
    onSuccess: (_, { id }) => {
      setCancelledId(id);
      setLastCount(null);
    },
  });

  const short = needs.filter(({ packsToBuy }) => packsToBuy > 0);
  const [onlyShort] = short.length === 1 ? short : [];
  const coverage = onlyShort && stockCoverage(onlyShort);
  const suggestions = catalog.suppliers
    .map((supplier) => ({ supplier, needs: short.filter(({ ingredient }) => ingredient.supplierId === supplier.id) }))
    .filter((suggestion) => suggestion.needs.length > 0);

  async function restorePurchase() {
    if (cancelledId) await bakeryApi.restorePurchase(cancelledId);
  }

  function showCount(count: SavedChange) {
    setLastCount(count);
    setCancelledId(null);
  }

  function findPanel() {
    const suggestion = suggestions.find(({ supplier }) => panelItems.purchase(supplier) === item);
    if (suggestion) return <PurchaseEditor key={item} {...suggestion} />;
    const arriving = stock.openPurchases.find((purchase) => panelItems.arrival(purchase) === item);
    if (arriving) return <ArrivalEditor key={item} purchase={arriving} catalog={catalog} />;
    const need = needs.find(({ ingredient }) => ingredient.id === item);
    if (need) return <IngredientEditor key={item} savedNeed={need} forecast={forecast} onSaved={showCount} />;
    return item === panelItems.movements && <MovementsPanel catalog={catalog} movements={stock.movements} />;
  }

  return (
    <WorkArea
      answer={
        <Answer
          period={text.period(format.fullDate(addDays(run.productionDate, PLANNED_DELIVERY_DAYS)))}
          note={
            short.length === 0 ? text.enough : coverage && messages.lasts(coverage.lastingDays, coverage.neededDays)
          }
        >
          {short.length === 0
            ? text.nothingToBuy
            : messages.isMissing(short.length, ingredientsInSentence(localization, short))}
        </Answer>
      }
      cards={
        <>
          {suggestions.map((suggestion, index) => (
            <PurchaseCard key={suggestion.supplier.id} {...suggestion} isMain={index === 0} />
          ))}
          {stock.openPurchases.length > 0 && (
            <OnTheWay
              purchases={stock.openPurchases}
              describe={({ items }) =>
                format.list(
                  items.map(({ ingredientId, packs }) => {
                    const { name, packKind } = findById(catalog.ingredients, ingredientId);
                    return messages.packsOf(messages.packs(packKind, packs, format.units(packs)), name.toLowerCase());
                  }),
                )
              }
              isCancelling={cancelPurchase.isPending}
              onCancel={(purchase) => cancelPurchase.mutate(purchase)}
            />
          )}
          <SavedChangeNotice change={lastCount} onUndone={() => setLastCount(null)} />
          <UndoNotice
            text={cancelledId && text.cancelled}
            onUndo={restorePurchase}
            onUndone={() => setCancelledId(null)}
          />
        </>
      }
      panel={findPanel()}
    >
      <StockList needs={needs} />
    </WorkArea>
  );
}

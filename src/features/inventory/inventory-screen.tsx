"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { usePanel } from "@/components/side-panel/use-panel";
import { SavedChangeNotice, type SavedChange } from "@/components/saved-change-notice";
import { SpreadsheetLink } from "@/components/spreadsheet-link";
import { UndoNotice } from "@/components/undo-notice";
import { WorkArea } from "@/components/work-area";
import { addDays } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { ingredientNeeds, missingToPick, stockCoverage } from "@/domain/purchasing";
import type { OpenPurchase } from "@/domain/stock";
import { ingredientsInSentence, packsInSentence } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import { ArrivalEditor } from "./arrival-editor";
import { IngredientEditor } from "./ingredient-editor";
import { MovementsPanel } from "./movements-panel";
import { OnTheWay } from "./on-the-way";
import { panelItems } from "./panel-items";
import { PurchaseCard } from "./purchase-card";
import { PurchaseEditor } from "./purchase-editor";
import { StockList } from "./stock-list";

type Notice =
  | { kind: "counted"; change: SavedChange }
  | { kind: "placed"; purchaseId: string }
  | { kind: "cancelled"; purchaseId: string }
  | { kind: "received" };

export function InventoryScreen() {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { item } = usePanel();
  const forecast = useForecast();
  const { catalog, run, stock } = forecast;
  const needs = ingredientNeeds(forecast);
  const [notice, setNotice] = useState<Notice | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const cancelPurchase = useMutation({
    mutationFn: ({ id }: OpenPurchase) => bakeryApi.cancelPurchase(id),
    onSuccess: (_, { id }) => {
      setNotice({ kind: "cancelled", purchaseId: id });
      title.current?.focus();
    },
  });

  const short = needs.filter(({ packsToBuy }) => packsToBuy > 0);
  const [onlyShort] = short.length === 1 ? short : [];
  const missingTonight = missingToPick(forecast);
  const describeStock = () => {
    const onTheWay = missingTonight.filter(({ id }) => !short.some(({ ingredient }) => ingredient.id === id));
    if (onTheWay.length > 0) {
      return {
        title: messages.cannotStart(
          missingTonight.length,
          ingredientsInSentence(localization, missingTonight),
          format.weekdayInSentence(run.productionDate),
        ),
        note: onTheWay.length === missingTonight.length && text.waitingForPurchase,
      };
    }
    if (short.length > 0) {
      const ingredients = short.map(({ ingredient }) => ingredient);
      const coverage = onlyShort && stockCoverage(onlyShort);
      return {
        title: messages.isMissing(short.length, ingredientsInSentence(localization, ingredients)),
        note: coverage && messages.lasts(coverage.lastingDays, coverage.neededDays),
      };
    }
    return { title: text.nothingToBuy, note: stock.openPurchases.length > 0 ? text.enoughWithPurchases : text.enough };
  };
  const answer = describeStock();
  const suggestions = catalog.suppliers
    .map((supplier) => ({ supplier, needs: short.filter(({ ingredient }) => ingredient.supplierId === supplier.id) }))
    .filter((suggestion) => suggestion.needs.length > 0);

  const describePurchase = ({ items }: OpenPurchase) =>
    packsInSentence(
      localization,
      items.map(({ ingredientId, packs }) => ({ ingredient: findById(catalog.ingredients, ingredientId), packs })),
    );

  const describePurchaseChange = () => {
    if (notice?.kind === "cancelled") return text.cancelled;
    const placed = notice?.kind === "placed" && stock.openPurchases.find(({ id }) => id === notice.purchaseId);
    return placed ? text.placed(describePurchase(placed)) : null;
  };

  async function undoPurchaseChange() {
    if (notice?.kind === "placed") await bakeryApi.cancelPurchase(notice.purchaseId);
    if (notice?.kind === "cancelled") await bakeryApi.restorePurchase(notice.purchaseId);
  }

  function showPlaced(purchaseId: string) {
    setNotice({ kind: "placed", purchaseId });
  }

  function findPanel() {
    const suggestion = suggestions.find(({ supplier }) => panelItems.purchase(supplier) === item);
    if (suggestion) return <PurchaseEditor key={item} {...suggestion} onPlaced={showPlaced} />;
    const arriving = stock.openPurchases.find((purchase) => panelItems.arrival(purchase) === item);
    if (arriving)
      return (
        <ArrivalEditor
          key={item}
          purchase={arriving}
          catalog={catalog}
          onReceived={() => setNotice({ kind: "received" })}
        />
      );
    const need = needs.find(({ ingredient }) => ingredient.id === item);
    if (need)
      return (
        <IngredientEditor
          key={item}
          savedNeed={need}
          forecast={forecast}
          onSaved={(change) => setNotice({ kind: "counted", change })}
        />
      );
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
          {suggestions.map((suggestion, index) => (
            <PurchaseCard
              key={suggestion.supplier.id}
              {...suggestion}
              isMain={index === 0}
              onPlaced={(purchaseId) => {
                showPlaced(purchaseId);
                title.current?.focus();
              }}
            />
          ))}
          {stock.openPurchases.length > 0 && (
            <OnTheWay
              purchases={stock.openPurchases}
              describe={describePurchase}
              isCancelling={cancelPurchase.isPending}
              onCancel={(purchase) => cancelPurchase.mutate(purchase)}
            />
          )}
          <SavedChangeNotice
            change={notice?.kind === "counted" ? notice.change : null}
            isReplaced={notice !== null}
            onUndone={() => setNotice(null)}
          />
          <UndoNotice
            text={describePurchaseChange()}
            isReplaced={notice !== null}
            onUndo={undoPurchaseChange}
            onUndone={() => setNotice(null)}
          />
          <p role="status" className="px-1 font-medium empty:hidden sheet:px-0">
            {notice?.kind === "received" && text.received}
          </p>
        </>
      }
      panel={findPanel()}
    >
      <StockList needs={needs} />
      <SpreadsheetLink>{text.importCount}</SpreadsheetLink>
    </WorkArea>
  );
}

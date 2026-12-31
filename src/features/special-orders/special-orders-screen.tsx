"use client";

import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { useAsksAboutLateOrders } from "@/components/late-orders";
import { NEW_ITEM, NewItemButton } from "@/components/new-item-button";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice } from "@/components/undo-notice";
import { WorkArea } from "@/components/work-area";
import { addDays, type IsoDate } from "@/domain/calendar";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { totalUnits } from "@/domain/production-run";
import { isOpenToChanges, isSameSpecialOrder } from "@/domain/special-order";
import { supplyOf } from "@/domain/supply";
import { describeMissingIngredients } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import { describeSupply, needsAttention } from "./describe-supply";
import { SpecialOrderDetail } from "./special-order-detail";
import { SpecialOrderEditor, type SpecialOrderChange } from "./special-order-editor";
import { SpecialOrderList } from "./special-order-list";

const DAYS_NAMED_BY_WEEKDAY = 6;

export function SpecialOrdersScreen() {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.specialOrders;
  const { item } = usePanel();
  const forecast = useForecast();
  const { catalog, run, specialOrders } = forecast;
  const asksAboutLateOrders = useAsksAboutLateOrders(run);
  const [lastChange, setLastChange] = useState<SpecialOrderChange | null>(null);

  const orders = specialOrders
    .filter(({ items }) => totalUnits(items) > 0)
    .toSorted((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))
    .map((order) => ({ order, supply: supplyOf(order, forecast), canChange: isOpenToChanges(order, run) }));
  const [first] = orders;
  const lastPlannedDate = addDays(run.productionDate, PLANNED_DELIVERY_DAYS);
  const opened = orders.find(({ order }) => order.id === item);

  const editing = { forecast, asksAboutLateOrders, onSaved: setLastChange };

  const describeDay = (date: IsoDate) =>
    date <= addDays(run.productionDate, DAYS_NAMED_BY_WEEKDAY)
      ? format.weekdayInSentence(date)
      : format.dayAndMonth(date);
  const describeOrders = () => {
    if (!first) return text.none;
    const toBuy = orders.flatMap(({ order, supply }) =>
      supply.kind === "to-buy" ? [{ order, purchases: supply.purchases }] : [],
    );
    const [missing, ...others] = toBuy;
    if (!missing) {
      const late = orders.find(({ supply }) => needsAttention(supply));
      if (late) return describeSupply(localization, late.supply, catalog.products);
      const isAnyLater = orders.some(({ supply }) => supply.kind === "later");
      return isAnyLater ? text.nothingMissingUntil(format.dayAndMonth(lastPlannedDate)) : text.nothingMissing;
    }
    const ingredientCount = missing.purchases.flatMap(({ needs }) => needs).length;
    return others.length > 0 || ingredientCount > 2
      ? text.needPurchase(toBuy.length)
      : text.missingFor(
          describeMissingIngredients(localization, missing.purchases),
          describeDay(missing.order.deliveryDate),
        );
  };
  const describeLastChange = () => {
    if (!lastChange) return null;
    const { before, after } = lastChange;
    const changed = after ?? before;
    const stored = specialOrders.find(({ id }) => id === changed?.id) ?? null;
    const canUndo =
      isSameSpecialOrder(stored, after) &&
      [before, after].every((order) => order === null || isOpenToChanges(order, run));
    if (!changed || !canUndo) return null;
    return after ? text.saved(changed.customerName) : text.cancelled(changed.customerName);
  };

  async function undo() {
    if (!lastChange) return;
    const { before, after } = lastChange;
    await bakeryApi.saveSpecialOrder({ productionDate: run.productionDate, before: after, after: before });
  }

  function findPanel() {
    if (item === NEW_ITEM) return <SpecialOrderEditor key={item} order={null} {...editing} />;
    if (!opened) return null;
    return opened.canChange ? (
      <SpecialOrderEditor key={item} order={opened.order} {...editing} />
    ) : (
      <SpecialOrderDetail {...opened} products={catalog.products} />
    );
  }

  return (
    <WorkArea
      usesFullWidth
      answer={
        <Answer
          note={first ? text.count(orders.length, describeDay(first.order.deliveryDate)) : text.madeToOrder}
          action={<NewItemButton label={text.add} />}
        >
          {describeOrders()}
        </Answer>
      }
      panel={findPanel()}
    >
      <div className="has-[p]:mb-3">
        <UndoNotice text={describeLastChange()} onUndo={undo} onUndone={() => setLastChange(null)} />
      </div>
      {first && <SpecialOrderList orders={orders} products={catalog.products} />}
      <p className="mt-3 px-1 text-soft sheet:px-0">{text.rule(PLANNED_DELIVERY_DAYS)}</p>
    </WorkArea>
  );
}

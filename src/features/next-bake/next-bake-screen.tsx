"use client";

import { useState } from "react";
import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { SegmentedControl } from "@/components/segmented-control";
import { usePanel } from "@/components/side-panel/use-panel";
import { SavedChangeNotice, type SavedChange } from "@/components/saved-change-notice";
import { WorkArea } from "@/components/work-area";
import { addDays, coveredDeliveries, firstProductionDateFrom } from "@/domain/calendar";
import { totalUnits } from "@/domain/production-run";
import { ingredientNeeds } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";
import { NextStep } from "./next-step";
import { OrderEditor } from "./order-editor";
import { groupOrders, type OrderGrouping } from "./order-groups";
import { OrderList } from "./order-list";
import { OrderDetail } from "./order-detail";

export function NextBakeScreen() {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.nextBake;
  const { item } = usePanel();
  const forecast = useForecast();
  const { catalog, run } = forecast;
  const needs = ingredientNeeds(forecast);
  const [grouping, setGrouping] = useState<OrderGrouping>("product");
  const [lastChange, setLastChange] = useState<SavedChange | null>(null);

  const isOpen = run.stage === "open";
  const hasShortage = needs.some(({ packsToBuy }) => packsToBuy > 0);
  const opened = [
    ...groupOrders("product", run.orders, catalog, localization),
    ...groupOrders("customer", run.orders, catalog, localization),
  ].find(({ id }) => id === item);
  const deliveryDays = coveredDeliveries(run.productionDate).map((date) =>
    messages.onDay(format.weekdayInSentence(date)),
  );
  const describeOrders = () => {
    if (isOpen) return !hasShortage && text.enough;
    if (run.stage !== "dispatched") return text.locked;
    return text.nextOne(format.fullDate(firstProductionDateFrom(addDays(run.productionDate, 1))));
  };
  const isBaked = run.stage === "produced" || run.stage === "dispatched";

  return (
    <WorkArea
      answer={
        <Answer
          period={text.period(format.fullDate(run.productionDate), format.list(deliveryDays))}
          note={describeOrders()}
        >
          {isBaked
            ? text.baked(format.units(totalUnits(run.produced)))
            : text.toBake(format.units(totalUnits(run.orders)))}
        </Answer>
      }
      cards={<NextStep run={run} needs={needs} />}
      panel={
        opened &&
        (isOpen ? (
          <OrderEditor key={opened.id} group={opened} forecast={forecast} onSaved={setLastChange} />
        ) : (
          <OrderDetail group={opened} />
        ))
      }
    >
      {isBaked && <h3 className="mb-2 px-1 text-section font-semibold sheet:px-0">{text.whatWasOrdered}</h3>}
      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1">
        <SegmentedControl
          legend={text.grouping}
          options={[
            { value: "product", label: text.byProduct },
            { value: "customer", label: text.byCustomer },
          ]}
          value={grouping}
          onChange={setGrouping}
        />
        <SavedChangeNotice change={lastChange} onUndone={() => setLastChange(null)} />
      </div>
      <OrderList
        label={text.listLabel}
        groups={groupOrders(grouping, run.orders, catalog, localization)}
        isOpen={isOpen}
      />
    </WorkArea>
  );
}

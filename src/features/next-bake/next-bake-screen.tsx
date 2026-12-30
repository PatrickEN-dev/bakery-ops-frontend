"use client";

import { useState } from "react";
import { useIngredientNeeds } from "@/api/use-ingredient-needs";
import { Answer } from "@/components/answer";
import { SegmentedControl } from "@/components/segmented-control";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice, type UndoableChange } from "@/components/undo-notice";
import { WorkArea } from "@/components/work-area";
import { coveredDeliveries } from "@/domain/calendar";
import { totalUnits } from "@/domain/production-run";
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
  const { catalog, run, needs, forecast } = useIngredientNeeds();
  const [grouping, setGrouping] = useState<OrderGrouping>("product");
  const [lastChange, setLastChange] = useState<UndoableChange | null>(null);

  const isOpen = run.stage === "open";
  const hasShortage = needs.some(({ packsToBuy }) => packsToBuy > 0);
  const opened = [
    ...groupOrders("product", run.orders, catalog, localization),
    ...groupOrders("customer", run.orders, catalog, localization),
  ].find(({ id }) => id === item);
  const deliveryDays = coveredDeliveries(run.productionDate).map((date) =>
    messages.onDay(format.weekdayInSentence(date)),
  );
  const isBaked = run.stage === "produced" || run.stage === "dispatched";

  return (
    <WorkArea
      answer={
        <Answer
          period={text.period(format.fullDate(run.productionDate), format.list(deliveryDays))}
          note={isOpen ? !hasShortage && text.enough : text.locked}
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
          <OrderEditor key={opened.id} group={opened} forecast={forecast} needs={needs} onSaved={setLastChange} />
        ) : (
          <OrderDetail group={opened} />
        ))
      }
    >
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
        <UndoNotice change={lastChange} onUndone={() => setLastChange(null)} />
      </div>
      <OrderList
        label={text.listLabel}
        groups={groupOrders(grouping, run.orders, catalog, localization)}
        isOpen={isOpen}
      />
    </WorkArea>
  );
}

"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForecast } from "@/api/use-forecast";
import { replaceAddress } from "@/components/address";
import { Answer } from "@/components/answer";
import { Arrival } from "@/components/arrival";
import { buttonStyles } from "@/components/button";
import { cn } from "@/components/cn";
import { NEW_ITEM, NewItemButton } from "@/components/new-item-button";
import { SavedCatalogNotice, type SavedCatalogChange } from "@/components/saved-catalog-notice";
import { SegmentedControl } from "@/components/segmented-control";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { usePanelState } from "@/components/side-panel/panel-provider";
import { usePanel } from "@/components/side-panel/use-panel";
import { SpreadsheetLink } from "@/components/spreadsheet-link";
import { WorkArea } from "@/components/work-area";
import { nextNightAfter } from "@/domain/production-run";
import { ordersByCustomer, usualSale } from "@/domain/usual-orders";
import { describeNightPeriod } from "@/i18n/describe-night-period";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import {
  CLOSING_TIME,
  ClosingTime,
  ClosingTimeEditor,
  ClosingTimeNotice,
  type ClosingTimeChange,
} from "./closing-time";
import { LateChanges } from "./late-changes";
import { NewCustomer } from "./new-customer";
import { OrderDetail } from "./order-detail";
import { OrderEditor } from "./order-editor";
import { groupOrders, type DescribeUsualSale, type OrderGrouping } from "./order-groups";
import { OrderList } from "./order-list";
import { PlanAgainstOrders } from "./plan-against-orders";

const GROUPING_PARAMETER = "by";

type Notice = { kind: "catalog"; change: SavedCatalogChange } | { kind: "closing-time"; change: ClosingTimeChange };

export function OrdersScreen() {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.orders;
  const { item } = usePanel();
  const { draft, setDeparture } = usePanelState();
  const forecast = useForecast();
  const { catalog, run, workDays, specialOrders, history } = forecast;
  const chosenGrouping = useSearchParams().get(GROUPING_PARAMETER);
  const isProductOpen = catalog.products.some(({ id }) => id === item);
  const grouping = chosenGrouping === "product" || (chosenGrouping === null && isProductOpen) ? "product" : "customer";
  const [notice, setNotice] = useState<Notice | null>(null);
  const showSaved = (change: SavedCatalogChange) => setNotice({ kind: "catalog", change });

  const opened = [
    ...groupOrders("product", run.orders, catalog, localization),
    ...groupOrders("customer", run.orders, catalog, localization),
  ].find(({ id }) => id === item);
  const { deliveryDates } = run;
  const customers = ordersByCustomer(run.orders, catalog, history, deliveryDates, workDays);
  const customersWithOrders = customers.filter(({ units }) => units > 0).length;
  const describeUsualSale: DescribeUsualSale = (orders) => {
    const units = usualSale(history, orders, deliveryDates, workDays);
    return units === null ? undefined : text.usuallySells(format.units(units));
  };
  const describeStage = () => {
    if (run.stage === "open") {
      return (
        <>
          {text.canChange(format.weekdayInSentence(run.productionDate))}{" "}
          <ClosingTime run={run} products={catalog.products} />{" "}
          <GuardedLink href={`/${language}/production/next-nights`} className={cn(buttonStyles.link, "-my-3")}>
            {text.planOtherNights}
          </GuardedLink>
        </>
      );
    }
    if (run.stage !== "dispatched") return text.locked;
    return text.closed(format.fullDate(nextNightAfter(run)));
  };

  function changeGrouping(chosen: OrderGrouping) {
    const leave = () => replaceAddress({ [GROUPING_PARAMETER]: chosen, item: null });
    if (draft) setDeparture({ leave });
    else leave();
  }

  function findPanel() {
    if (run.stage !== "open") {
      return (
        opened && (
          <OrderDetail group={opened} run={run} products={catalog.products} describeUsualSale={describeUsualSale} />
        )
      );
    }
    if (item === NEW_ITEM) return <NewCustomer catalog={catalog} run={run} onSaved={showSaved} />;
    if (item === CLOSING_TIME) {
      return (
        <ClosingTimeEditor
          run={run}
          products={catalog.products}
          onSaved={(change) => setNotice({ kind: "closing-time", change })}
        />
      );
    }
    return (
      opened && (
        <OrderEditor
          key={opened.id}
          group={opened}
          forecast={forecast}
          describeUsualSale={describeUsualSale}
          onSaved={showSaved}
        />
      )
    );
  }

  return (
    <WorkArea
      usesFullWidth
      answer={
        <Answer
          period={describeNightPeriod(localization, run)}
          note={describeStage()}
          action={run.stage === "open" && <NewItemButton label={messages.customerForm.newCustomer} />}
        >
          {text.ordered(
            customersWithOrders,
            messages.customers(customersWithOrders),
            describeQuantities(localization, run.orders, catalog.products),
          )}
        </Answer>
      }
      panel={findPanel()}
    >
      {run.stage === "open" && <PlanAgainstOrders run={run} products={catalog.products} />}
      <LateChanges customers={catalog.customers} specialOrders={specialOrders} />
      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1">
        <SegmentedControl
          legend={text.grouping}
          options={[
            { value: "customer", label: text.byCustomer },
            { value: "product", label: text.byProduct },
          ]}
          value={grouping}
          onChange={changeGrouping}
        />
        <SavedCatalogNotice
          saved={notice?.kind === "catalog" ? notice.change : null}
          use={forecast}
          isReplaced={notice !== null}
          onUndone={() => setNotice(null)}
        />
        <ClosingTimeNotice
          change={notice?.kind === "closing-time" ? notice.change : null}
          isReplaced={notice !== null}
          onUndone={() => setNotice(null)}
        />
      </div>
      <Arrival key={grouping}>
        <OrderList
          label={text.listLabel}
          groups={groupOrders(grouping, run.orders, catalog, localization)}
          customers={customers}
          specialOrders={specialOrders}
          run={run}
        />
      </Arrival>
      {grouping === "customer" && customers.some(({ usualUnits }) => usualUnits !== null) && (
        <p className="mt-3 px-1 text-soft sheet:px-0">{text.usualRule}</p>
      )}
      {run.stage === "open" && <SpreadsheetLink>{text.importOrders}</SpreadsheetLink>}
    </WorkArea>
  );
}

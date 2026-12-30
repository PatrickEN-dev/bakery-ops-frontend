"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForecast } from "@/api/use-forecast";
import { replaceAddress } from "@/components/address";
import { Answer } from "@/components/answer";
import { Arrival } from "@/components/arrival";
import { buttonStyles } from "@/components/button";
import { cn } from "@/components/cn";
import { SavedChangeNotice, type SavedChange } from "@/components/saved-change-notice";
import { SegmentedControl } from "@/components/segmented-control";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { usePanelState } from "@/components/side-panel/panel-provider";
import { usePanel } from "@/components/side-panel/use-panel";
import { SpreadsheetLink } from "@/components/spreadsheet-link";
import { WorkArea } from "@/components/work-area";
import { addDays, coveredDeliveries, firstProductionDateFrom } from "@/domain/calendar";
import { ordersByCustomer, usualSale } from "@/domain/usual-orders";
import { describeNightPeriod } from "@/i18n/describe-night-period";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { OrderDetail } from "./order-detail";
import { OrderEditor } from "./order-editor";
import { groupOrders, type DescribeUsualSale, type OrderGrouping } from "./order-groups";
import { OrderList } from "./order-list";

const GROUPING_PARAMETER = "by";

export function OrdersScreen() {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.orders;
  const { item } = usePanel();
  const { draft, setDeparture } = usePanelState();
  const { history, ...forecast } = useForecast();
  const { catalog, run, specialOrders } = forecast;
  const chosenGrouping = useSearchParams().get(GROUPING_PARAMETER);
  const isProductOpen = catalog.products.some(({ id }) => id === item);
  const grouping = chosenGrouping === "product" || (chosenGrouping === null && isProductOpen) ? "product" : "customer";
  const [lastChange, setLastChange] = useState<SavedChange | null>(null);

  const opened = [
    ...groupOrders("product", run.orders, catalog, localization),
    ...groupOrders("customer", run.orders, catalog, localization),
  ].find(({ id }) => id === item);
  const deliveryDates = coveredDeliveries(run.productionDate);
  const customers = ordersByCustomer(run.orders, catalog.customers, history, deliveryDates);
  const customersWithOrders = customers.filter(({ units }) => units > 0).length;
  const describeUsualSale: DescribeUsualSale = (orders) => {
    const units = usualSale(history, orders, deliveryDates);
    return units === null ? undefined : text.usuallySells(format.units(units));
  };
  const describeStage = () => {
    if (run.stage === "open") {
      return (
        <>
          {text.canChange(format.weekdayInSentence(run.productionDate))}{" "}
          <GuardedLink href={`/${language}/production/next-nights`} className={cn(buttonStyles.link, "-my-3")}>
            {text.planOtherNights}
          </GuardedLink>
        </>
      );
    }
    if (run.stage !== "dispatched") return text.locked;
    return text.closed(format.fullDate(firstProductionDateFrom(addDays(run.productionDate, 1))));
  };

  function changeGrouping(chosen: OrderGrouping) {
    const leave = () => replaceAddress({ [GROUPING_PARAMETER]: chosen, item: null });
    if (draft) setDeparture({ leave });
    else leave();
  }

  return (
    <WorkArea
      usesFullWidth
      answer={
        <Answer period={describeNightPeriod(localization, run.productionDate)} note={describeStage()}>
          {text.ordered(
            customersWithOrders,
            messages.customers(customersWithOrders),
            describeQuantities(localization, run.orders, catalog.products),
          )}
        </Answer>
      }
      panel={
        opened &&
        (run.stage === "open" ? (
          <OrderEditor
            key={opened.id}
            group={opened}
            forecast={forecast}
            describeUsualSale={describeUsualSale}
            onSaved={setLastChange}
          />
        ) : (
          <OrderDetail group={opened} run={run} products={catalog.products} describeUsualSale={describeUsualSale} />
        ))
      }
    >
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
        <SavedChangeNotice change={lastChange} onUndone={() => setLastChange(null)} />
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

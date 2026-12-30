"use client";

import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, historyQuery, planAdjustmentsQuery, productionRunQuery } from "@/api/queries";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { coveredDeliveries, type IsoDate } from "@/domain/calendar";
import { planDeliveriesAfterRun } from "@/domain/planning";
import { batchesFor, unitsOf } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { PlanDetail } from "./plan-detail";
import { WeekList } from "./week-list";
import type { SelectedQuantity, WeekViewProps } from "./week-rows";
import { WeekSheet } from "./week-sheet";

export function WeekScreen() {
  const { language, messages, format } = useLocalization();
  const isSheetLayout = useSheetLayout();
  const [selected, setSelected] = useState<SelectedQuantity | null>(null);
  const setPlannedQuantity = useMutation({ mutationFn: bakeryApi.setPlannedQuantity });
  const [{ data: catalog }, { data: run }, { data: adjustments }, { data: history }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, planAdjustmentsQuery, historyQuery],
  });
  const { productionDate } = run;
  const { products } = catalog;

  const plannedDeliveries = planDeliveriesAfterRun({ productionDate, products, history, adjustments });
  const rows = products.map((product) => {
    const runUnits = unitsOf(run.orders, product.id);
    const planned = plannedDeliveries.flatMap(({ deliveryDate, quantities }) =>
      quantities
        .filter(({ productId }) => productId === product.id)
        .map((quantity) => ({ ...quantity, deliveryDate, batches: batchesFor(product, quantity.units) })),
    );
    return {
      product,
      runUnits,
      runBatches: batchesFor(product, runUnits),
      planned,
      totalUnits: planned.reduce((total, { units }) => total + units, runUnits),
    };
  });
  const plan = (deliveryDate: IsoDate, productId: string, units: number | null) =>
    setPlannedQuantity.mutateAsync({ productionDate, deliveryDate, productId, units });
  const runDeliveries = coveredDeliveries(productionDate);
  const lastDelivery = plannedDeliveries.at(-1)?.deliveryDate ?? productionDate;
  const view: WeekViewProps = {
    rows,
    productionDate,
    runDeliveries,
    plannedDeliveries,
    onPlan: plan,
    onSelect: setSelected,
  };

  return (
    <>
      <p className="px-4 text-product sheet:px-8">
        {messages.week.period(format.fullDate(runDeliveries[0] ?? productionDate), format.fullDate(lastDelivery))}
      </p>
      {isSheetLayout ? (
        <>
          <PlanDetail rows={rows} selected={selected} onPlan={plan} />
          <WeekSheet {...view} />
        </>
      ) : (
        <WeekList {...view} />
      )}
    </>
  );
}

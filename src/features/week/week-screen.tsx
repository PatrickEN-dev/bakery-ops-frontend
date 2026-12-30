"use client";

import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { catalogQuery, historyQuery, planAdjustmentsQuery, productionRunQuery } from "@/api/queries";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { ScreenIntro } from "@/components/screen";
import { addDays, coveredDeliveries } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { planDeliveriesAfterRun, PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { batchesFor, unitsOf } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { WeekList } from "./week-list";
import { WeekSheet } from "./week-sheet";
import type { WeekViewProps } from "./week-view";

export function WeekScreen() {
  const { language, messages, format } = useLocalization();
  const isSheetLayout = useSheetLayout();
  const setPlannedQuantity = useMutation({ mutationFn: bakeryApi.setPlannedQuantity });
  const [{ data: catalog }, { data: run }, { data: adjustments }, { data: history }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, planAdjustmentsQuery, historyQuery],
  });
  const { productionDate } = run;
  const { products } = catalog;

  const view: WeekViewProps = {
    productionDate,
    runDeliveries: coveredDeliveries(productionDate),
    runQuantities: products.map((product) => {
      const units = unitsOf(run.orders, product.id);
      return { product, units, batches: batchesFor(product, units) };
    }),
    days: planDeliveriesAfterRun({ productionDate, products, history, adjustments }).map(
      ({ deliveryDate, productionDate: bakeDate, quantities }) => ({
        deliveryDate,
        productionDate: bakeDate,
        cells: quantities.map((quantity) => {
          const product = findById(products, quantity.productId);
          return { ...quantity, deliveryDate, product, batches: batchesFor(product, quantity.units) };
        }),
      }),
    ),
    onPlan: ({ deliveryDate, productId }, units) =>
      setPlannedQuantity.mutateAsync({ productionDate, deliveryDate, productId, units }),
  };

  return (
    <>
      <ScreenIntro>
        {messages.week.period(
          format.fullDate(addDays(productionDate, 1)),
          format.fullDate(addDays(productionDate, PLANNED_DELIVERY_DAYS)),
        )}
      </ScreenIntro>
      {isSheetLayout ? <WeekSheet {...view} /> : <WeekList {...view} />}
    </>
  );
}

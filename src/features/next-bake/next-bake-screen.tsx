"use client";

import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { useIngredientNeeds } from "@/api/use-ingredient-needs";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { coveredDeliveries, type IsoDate } from "@/domain/calendar";
import { batchesFor, totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { IngredientSection } from "./ingredient-section";
import { OrderList } from "./order-list";
import { OrderNotice } from "./order-notice";
import type { OrderViewProps } from "./order-quantity";
import { OrderSheet } from "./order-sheet";

export function NextBakeScreen() {
  const { messages, format } = useLocalization();
  const text = messages.nextBake;
  const isSheetLayout = useSheetLayout();
  const { catalog, run, needs } = useIngredientNeeds();
  const setOrderQuantity = useMutation({ mutationFn: bakeryApi.setOrderQuantity });

  const isOpen = run.stage === "open";
  const hasEdits = run.orders.some(({ units, originalUnits }) => units !== originalUnits);
  const rows = catalog.products.map((product) => {
    const orders = run.orders.filter(({ productId }) => productId === product.id);
    const units = totalUnits(orders);
    return {
      product,
      orders,
      units,
      originalUnits: orders.reduce((total, order) => total + order.originalUnits, 0),
      batches: batchesFor(product, units),
    };
  });
  const orderView: OrderViewProps = {
    rows,
    customers: catalog.customers,
    isOpen,
    onChange: ({ customerId, productId }, units) =>
      setOrderQuantity.mutateAsync({ productionDate: run.productionDate, customerId, productId, units }),
  };
  const onDay = (date: IsoDate) => messages.onDay(format.fullDate(date));

  return (
    <>
      <div className="mb-3 contents sheet:mb-4 sheet:flex sheet:items-end sheet:justify-between sheet:gap-8">
        <p className="px-4 text-soft max-sheet:pb-3 sheet:w-72 sheet:shrink-0 sheet:px-0 desk:w-auto">
          <span className="max-desk:block">
            {text.bake} <b className="font-medium text-ink">{onDay(run.productionDate)}</b>.
          </span>{" "}
          <span className="max-desk:block">
            {text.deliver}{" "}
            <b className="font-medium text-ink">
              {format.list(coveredDeliveries(run.productionDate).map(onDay))}
            </b>
            .
          </span>
        </p>
        <OrderNotice needs={needs} isOpen={isOpen} hasEdits={hasEdits} />
      </div>
      <div className="grid gap-4 sheet:gap-6">
        {isSheetLayout ? <OrderSheet {...orderView} /> : <OrderList {...orderView} />}
        <IngredientSection needs={needs} />
      </div>
    </>
  );
}

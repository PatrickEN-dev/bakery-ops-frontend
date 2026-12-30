"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { bakeryApi } from "@/api/client";
import { useIngredientNeeds } from "@/api/use-ingredient-needs";
import { useSheetLayout } from "@/components/use-sheet-layout";
import { coveredDeliveries, type IsoDate } from "@/domain/calendar";
import { batchesFor, totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { IngredientSection } from "./ingredient-section";
import { OrderList } from "./order-list";
import type { OrderViewProps } from "./order-cells";
import { OrderSheet } from "./order-sheet";
import { ShortageNotice } from "./shortage-notice";

export function NextBakeScreen() {
  const { language, messages, format } = useLocalization();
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
    customers: catalog.customers.toSorted((a, b) => a.segment.localeCompare(b.segment)),
    isOpen,
    onChange: ({ customerId, productId }, units) =>
      setOrderQuantity.mutateAsync({ productionDate: run.productionDate, customerId, productId, units }),
  };
  const onDay = (date: IsoDate) => messages.onDay(format.fullDate(date));

  return (
    <>
      <div className="bg-yolk px-4 pb-3 text-product sheet:px-8 sheet:pb-4">
        <p>{text.bakeOn(onDay(run.productionDate))}</p>
        <p>{text.deliverOn(format.list(coveredDeliveries(run.productionDate).map(onDay)))}</p>
      </div>
      <div className="order-first grid content-start gap-1 px-4 py-3 text-ink-soft sheet:order-none sheet:col-start-2 sheet:row-span-2 sheet:row-start-1 sheet:px-6 sheet:pt-7">
        <ShortageNotice needs={needs} />
        {isOpen ? (
          <p>{hasEdits ? text.open : text.invitation}</p>
        ) : (
          <p>
            {text.locked}{" "}
            <Link href={`/${language}/day-close`} className="text-ink underline hover:decoration-2">
              {text.openDayClose}
            </Link>
          </p>
        )}
      </div>
      <div className="sheet:col-span-2">
        {isSheetLayout ? <OrderSheet {...orderView} /> : <OrderList {...orderView} />}
      </div>
      <IngredientSection needs={needs} />
    </>
  );
}

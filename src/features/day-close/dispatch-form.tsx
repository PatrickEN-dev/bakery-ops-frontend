import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { useSheetLayout } from "@/components/use-sheet-layout";
import type { Catalog } from "@/domain/catalog";
import {
  totalUnits,
  unitsOf,
  type CustomerQuantity,
  type ProducedQuantity,
  type ProductionRun,
} from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DispatchList } from "./dispatch-list";
import { DispatchSheet } from "./dispatch-sheet";
import type { DispatchViewProps } from "./dispatch-quantity";
import { StepForm } from "./step-form";

type DispatchFormProps = {
  run: ProductionRun;
  produced: ProducedQuantity[];
  catalog: Catalog;
};

const orderKey = ({ customerId, productId }: CustomerQuantity) => `${customerId}/${productId}`;

export function DispatchForm({ run, produced, catalog }: DispatchFormProps) {
  const { messages, format } = useLocalization();
  const isSheetLayout = useSheetLayout();
  const text = messages.dayClose;
  const [typedUnits, setTypedUnits] = useState<Record<string, number>>({});
  const confirmDispatch = useMutation({ mutationFn: bakeryApi.confirmDispatch });

  const deliveries = run.orders.map((order) => ({
    order,
    units: typedUnits[orderKey(order)] ?? order.units,
  }));
  const rows = catalog.products.map((product) => {
    const productDeliveries = deliveries.filter(({ order }) => order.productId === product.id);
    const producedUnits = unitsOf(produced, product.id);
    const dispatchedUnits = totalUnits(productDeliveries);
    return {
      product,
      deliveries: productDeliveries.filter(({ order }) => order.units > 0),
      producedUnits,
      dispatchedUnits,
      balance: producedUnits - dispatchedUnits,
    };
  });
  const short = rows.filter(({ balance }) => balance < 0);
  const view: DispatchViewProps = {
    rows,
    customers: catalog.customers,
    onDispatch: (order, units) => setTypedUnits({ ...typedUnits, [orderKey(order)]: units }),
  };

  return (
    <StepForm
      label={text.steps.dispatch}
      problem={
        short.length > 0
          ? text.notEnoughProduced(
              format.list(
                short.map(({ product, balance }) => text.missingUnits(product.name, messages.unitCount(-balance, format.units(-balance)))),
              ),
            )
          : undefined
      }
      confirmLabel={text.confirmDispatch}
      isSaving={confirmDispatch.isPending}
      onConfirm={() =>
        confirmDispatch.mutate({
          productionDate: run.productionDate,
          dispatched: deliveries.map(({ order: { customerId, productId }, units }) => ({
            customerId,
            productId,
            units,
          })),
        })
      }
    >
      {isSheetLayout ? <DispatchSheet {...view} /> : <DispatchList {...view} />}
    </StepForm>
  );
}

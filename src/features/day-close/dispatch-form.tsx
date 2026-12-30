import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { Chevron } from "@/components/chevron";
import { NumberField } from "@/components/number-field";
import { findById, type Catalog } from "@/domain/catalog";
import {
  MAX_UNITS,
  totalUnits,
  unitsOf,
  type CustomerQuantity,
  type ProducedQuantity,
  type ProductionRun,
} from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { StepForm } from "./step-form";

type DispatchFormProps = {
  run: ProductionRun;
  produced: ProducedQuantity[];
  catalog: Catalog;
};

const summaryColumns = "grid grid-cols-[1fr_repeat(3,64px)_12px] items-center gap-3";

const orderKey = ({ customerId, productId }: CustomerQuantity) => `${customerId}/${productId}`;

export function DispatchForm({ run, produced, catalog }: DispatchFormProps) {
  const { messages, format } = useLocalization();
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
  const [initiallyShortIds] = useState(() => short.map(({ product }) => product.id));

  return (
    <StepForm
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
      <div
        className={`${summaryColumns} h-9 items-end pb-1 text-right text-note font-semibold font-stretch-88%`}
      >
        <span className="text-left">{text.product}</span>
        <span>{text.produced}</span>
        <span>{text.dispatched}</span>
        <span>{text.leftOver}</span>
      </div>
      {rows.map(({ product, deliveries: ownDeliveries, producedUnits, dispatchedUnits, balance }) => (
        <details key={product.id} open={initiallyShortIds.includes(product.id)} className="group">
          <summary
            className={`${summaryColumns} min-h-13 cursor-pointer list-none text-right hover:underline sheet:min-h-11 [&::-webkit-details-marker]:hidden`}
          >
            <span className="text-left font-semibold">{product.name}</span>
            <span>{format.units(producedUnits)}</span>
            <span>{format.units(dispatchedUnits)}</span>
            <span className={cn(balance < 0 && "font-semibold text-alert")}>{format.units(balance)}</span>
            <Chevron />
          </summary>
          <ul className="pb-4">
            {ownDeliveries.map(({ order, units }) => {
              const customer = findById(catalog.customers, order.customerId);
              return (
                <li
                  key={customer.id}
                  className="flex h-12 items-center justify-between gap-4 pr-[100px] pl-4 sheet:h-10"
                >
                  <span>{customer.name}</span>
                  <NumberField
                    kind="units"
                    label={text.dispatchedLabel(product.name, customer.name)}
                    value={units}
                    maximum={MAX_UNITS}
                    isEdited={units !== order.units}
                    onCommit={(typed) => setTypedUnits({ ...typedUnits, [orderKey(order)]: typed })}
                  />
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </StepForm>
  );
}

import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { Chevron } from "@/components/chevron";
import { NumberField } from "@/components/number-field";
import { Button } from "@/components/ui/button";
import { findById, type Catalog } from "@/domain/catalog";
import {
  dispatchBalance,
  unitsOf,
  type CustomerQuantity,
  type ProducedQuantity,
  type ProductionRun,
} from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type DispatchFormProps = {
  run: ProductionRun;
  produced: ProducedQuantity[];
  catalog: Catalog;
  onConfirmed: () => void;
};

const summaryColumns = "grid grid-cols-[1fr_repeat(3,64px)_12px] items-center gap-3";

function sameOrder(a: CustomerQuantity, b: CustomerQuantity): boolean {
  return a.customerId === b.customerId && a.productId === b.productId;
}

export function DispatchForm({ run, produced, catalog, onConfirmed }: DispatchFormProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const [typed, setTyped] = useState<CustomerQuantity[]>([]);
  const confirmDispatch = useMutation({ mutationFn: bakeryApi.confirmDispatch });

  const dispatched = run.orders.map((order) => ({
    customerId: order.customerId,
    productId: order.productId,
    units: typed.find((quantity) => sameOrder(quantity, order))?.units ?? order.units,
  }));
  const rows = catalog.products.map((product) => ({
    product,
    orders: run.orders.filter(({ productId, units }) => productId === product.id && units > 0),
    balance: dispatchBalance(produced, dispatched, product.id),
  }));
  const [initiallyShort] = useState(() =>
    rows.filter(({ balance }) => balance < 0).map(({ product }) => product.id),
  );
  const short = rows.filter(({ balance }) => balance < 0);

  return (
    <>
      <div
        className={`${summaryColumns} h-9 items-end pb-1 text-right text-note font-semibold font-stretch-88%`}
      >
        <span className="text-left">{text.product}</span>
        <span>{text.produced}</span>
        <span>{text.dispatched}</span>
        <span>{text.leftOver}</span>
      </div>
      {rows.map(({ product, orders, balance }) => (
        <details key={product.id} open={initiallyShort.includes(product.id)} className="group">
          <summary
            className={`${summaryColumns} min-h-13 cursor-pointer list-none text-right hover:underline sheet:min-h-11 [&::-webkit-details-marker]:hidden`}
          >
            <span className="text-left font-semibold">{product.name}</span>
            <span>{format.units(unitsOf(produced, product.id))}</span>
            <span>{format.units(unitsOf(dispatched, product.id))}</span>
            <span className={cn(balance < 0 && "font-semibold text-alert")}>{format.units(balance)}</span>
            <Chevron />
          </summary>
          <ul className="pb-4">
            {orders.map((order) => {
              const customer = findById(catalog.customers, order.customerId);
              const units = unitsOf(
                dispatched.filter((quantity) => sameOrder(quantity, order)),
                product.id,
              );
              return (
                <li
                  key={customer.id}
                  className="flex h-12 items-center justify-between gap-4 pr-6 pl-4 sheet:h-10"
                >
                  <span>{customer.name}</span>
                  <NumberField
                    kind="units"
                    label={text.dispatchedLabel(product.name, customer.name)}
                    value={units}
                    isEdited={units !== order.units}
                    onCommit={(typedUnits) =>
                      setTyped([
                        ...typed.filter((quantity) => !sameOrder(quantity, order)),
                        { customerId: customer.id, productId: product.id, units: typedUnits },
                      ])
                    }
                  />
                </li>
              );
            })}
          </ul>
        </details>
      ))}
      <p role="status" className="mt-4 font-semibold text-alert empty:hidden">
        {short.length > 0 &&
          text.notEnoughProduced(
            format.list(
              short.map(({ product, balance }) => text.missingUnits(product.name, format.units(-balance))),
            ),
          )}
      </p>
      <Button
        className="mt-4"
        disabled={short.length > 0 || confirmDispatch.isPending}
        onClick={() =>
          confirmDispatch.mutate(
            { productionDate: run.productionDate, dispatched },
            { onSuccess: onConfirmed },
          )
        }
      >
        {text.confirmDispatch}
      </Button>
    </>
  );
}

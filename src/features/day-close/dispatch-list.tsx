import { cn } from "cn";
import { useState } from "react";
import { Disclosure } from "@/components/disclosure";
import { useLocalization } from "@/i18n/localization-provider";
import { DispatchQuantity, type DispatchViewProps } from "./dispatch-quantity";

export function DispatchList({ rows, customers, onDispatch }: DispatchViewProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  const [initiallyShortIds] = useState(() =>
    rows.filter(({ balance }) => balance < 0).map(({ product }) => product.id),
  );
  return rows.map((row) => {
    const { product, producedUnits, dispatchedUnits, balance } = row;
    return (
      <Disclosure
        key={product.id}
        startsOpen={initiallyShortIds.includes(product.id)}
        title={product.name}
        figure={<span className={cn(balance < 0 && "text-alert")}>{format.units(balance)}</span>}
        detail={text.producedAndDispatched(format.units(producedUnits), format.units(dispatchedUnits))}
        figureDetail={text.leftOver}
      >
        <ul>
          {customers
            .filter(({ id }) => row.deliveries.some(({ order }) => order.customerId === id))
            .map((customer) => (
              <li
                key={customer.id}
                className="flex min-h-14 items-center justify-between gap-3 border-t border-line-soft px-4"
              >
                {customer.shortName}
                <DispatchQuantity row={row} customer={customer} look="box" onDispatch={onDispatch} />
              </li>
            ))}
        </ul>
      </Disclosure>
    );
  });
}

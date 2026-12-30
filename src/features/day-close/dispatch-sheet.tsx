import { cn } from "cn";
import { ProductSheet } from "@/components/product-sheet";
import { groupBySegment } from "@/domain/catalog";
import { useLocalization } from "@/i18n/localization-provider";
import { DispatchQuantity, type DispatchViewProps } from "./dispatch-quantity";

export function DispatchSheet({ rows, customers, onDispatch }: DispatchViewProps) {
  const { messages, format } = useLocalization();
  const text = messages.dayClose;
  return (
    <ProductSheet
      label={text.steps.dispatch}
      columns={rows.map(({ product }) => ({ product }))}
      summary={
        <>
          <tr className="text-soft *:h-6.5">
            <th scope="row" className="font-normal">
              {text.produced}
            </th>
            {rows.map(({ product, producedUnits }) => (
              <td key={product.id}>{format.units(producedUnits)}</td>
            ))}
          </tr>
          <tr className="text-soft *:h-6.5">
            <th scope="row" className="font-normal">
              {text.dispatched}
            </th>
            {rows.map(({ product, dispatchedUnits }) => (
              <td key={product.id}>{format.units(dispatchedUnits)}</td>
            ))}
          </tr>
          <tr className="font-semibold *:h-10">
            <th scope="row">{text.leftOver}</th>
            {rows.map(({ product, balance }) => (
              <td key={product.id} className={cn("text-section", balance < 0 && "text-alert")}>
                {format.units(balance)}
              </td>
            ))}
          </tr>
        </>
      }
    >
      {groupBySegment(customers).map(({ segment, customers: segmentCustomers }) => (
        <tbody key={segment}>
          <tr className="section-row">
            <th scope="rowgroup" colSpan={rows.length + 1}>
              {messages.segments[segment]}
            </th>
          </tr>
          {segmentCustomers.map((customer) => (
            <tr key={customer.id} className="entry-row">
              <th scope="row">{customer.shortName}</th>
              {rows.map((row) => (
                <td
                  key={row.product.id}
                  className={cn("not-has-[input]:bg-tint", row.balance < 0 && "has-[input]:bg-alert-pale")}
                >
                  <DispatchQuantity row={row} customer={customer} look="cell" onDispatch={onDispatch} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      ))}
    </ProductSheet>
  );
}

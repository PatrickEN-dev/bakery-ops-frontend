import type { ReactNode } from "react";
import { findById, type Customer, type Product } from "@/domain/catalog";
import type { DeliveryRecord } from "@/domain/history";
import { lossRate, summarizeLosses, type CustomerLoss } from "@/domain/losses";
import { useLocalization } from "@/i18n/localization-provider";

type ProductLossTableProps = { products: Product[]; records: DeliveryRecord[] };

export function ProductLossTable({ products, records }: ProductLossTableProps) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  const rows = products
    .map((product) => {
      const summary = summarizeLosses(records.filter(({ productId }) => productId === product.id));
      return { product, summary, lossCents: summary.productionLossCents + summary.salesLossCents };
    })
    .toSorted((a, b) => b.lossCents - a.lossCents);
  return (
    <LossTable
      id="by-product"
      title={text.byProductTitle}
      columns={[text.product, text.ofProduced, text.ofDispatched, text.value]}
    >
      {rows.map(({ product, summary, lossCents }) => (
        <tr key={product.id} className="h-11 text-right">
          <th scope="row" className="text-left font-semibold">
            {product.name}
          </th>
          <td>
            {format.percent(
              lossRate(summary.producedUnits - summary.dispatchedUnits, summary.producedUnits) ?? 0,
            )}
          </td>
          <td>
            {format.percent(lossRate(summary.dispatchedUnits - summary.soldUnits, summary.dispatchedUnits) ?? 0)}
          </td>
          <td>{format.price(lossCents)}</td>
        </tr>
      ))}
    </LossTable>
  );
}

type CustomerLossTableProps = { customers: Customer[]; losses: CustomerLoss[] };

export function CustomerLossTable({ customers, losses }: CustomerLossTableProps) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  return (
    <LossTable
      id="by-customer"
      title={text.byCustomerTitle}
      columns={[text.customer, text.ofDispatched, text.value]}
    >
      {losses
        .toSorted((a, b) => b.salesLossCents - a.salesLossCents)
        .map(({ customerId, dispatchedUnits, soldUnits, salesLossCents }) => (
          <tr key={customerId} className="h-11 text-right">
            <th scope="row" className="text-left font-semibold">
              {findById(customers, customerId).name}
            </th>
            <td>{format.percent(lossRate(dispatchedUnits - soldUnits, dispatchedUnits) ?? 0)}</td>
            <td>{format.price(salesLossCents)}</td>
          </tr>
        ))}
    </LossTable>
  );
}

type LossTableProps = { id: string; title: string; columns: string[]; children: ReactNode };

function LossTable({ id, title, columns, children }: LossTableProps) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-section font-bold">
        {title}
      </h2>
      <table aria-labelledby={id} className="mt-2 w-full">
        <thead>
          <tr className="h-11 text-right align-bottom text-note font-stretch-88% *:pb-1.5 *:font-semibold">
            {columns.map((column) => (
              <th key={column} scope="col" className="pl-4 first:pl-0 first:text-left">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:pl-4">{children}</tbody>
      </table>
    </section>
  );
}

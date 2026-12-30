import type { ReactNode } from "react";
import { findById, type Customer, type Product } from "@/domain/catalog";
import type { DeliveryRecord } from "@/domain/history";
import { summarizeLosses, type CustomerLoss } from "@/domain/losses";
import { useLocalization } from "@/i18n/localization-provider";

type ProductLossTableProps = { products: Product[]; records: DeliveryRecord[] };

export function ProductLossTable({ products, records }: ProductLossTableProps) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  const rows = products
    .map((product) => ({
      product,
      ...summarizeLosses(records.filter(({ productId }) => productId === product.id)),
    }))
    .toSorted((a, b) => b.totalLossCents - a.totalLossCents);
  return (
    <LossTable
      id="by-product"
      title={text.byProductTitle}
      columns={[text.product, text.ofProduced, text.ofDispatched, text.value]}
    >
      {rows.map(({ product, productionLossRate, salesLossRate, totalLossCents }) => (
        <tr key={product.id} className="h-11 text-right">
          <th scope="row" className="text-left font-semibold">
            {product.name}
          </th>
          <td>{format.percent(productionLossRate)}</td>
          <td>{format.percent(salesLossRate)}</td>
          <td>{format.price(totalLossCents)}</td>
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
        .map(({ customerId, salesLossRate, salesLossCents }) => (
          <tr key={customerId} className="h-11 text-right">
            <th scope="row" className="text-left font-semibold">
              {findById(customers, customerId).name}
            </th>
            <td>{format.percent(salesLossRate)}</td>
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

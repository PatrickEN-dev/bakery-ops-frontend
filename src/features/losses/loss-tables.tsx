import type { ReactNode } from "react";
import { Panel } from "@/components/panel";
import type { Customer, Product } from "@/domain/catalog";
import type { DeliveryRecord } from "@/domain/history";
import { customerLoss, summarizeLosses } from "@/domain/losses";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";

export function ProductLossTable({ products, records }: { products: Product[]; records: DeliveryRecord[] }) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  const rows = products
    .map((product) => ({
      product,
      ...summarizeLosses(records.filter(({ productId }) => productId === product.id)),
    }))
    .toSorted((a, b) => b.totalLossCents - a.totalLossCents);
  const largestCents = rows[0]?.totalLossCents ?? 0;
  return (
    <LossTable
      id="by-product"
      title={text.byProductTitle}
      subject={text.product}
      rates={[
        [text.production, text.ofProduced],
        [text.sales, text.ofDispatched],
      ]}
    >
      {rows.map(({ product, productionLossRate, salesLossRate, totalLossCents }) => (
        <tr key={product.id}>
          <th scope="row">{product.name}</th>
          <td>{format.percent(productionLossRate)}</td>
          <td>{format.percent(salesLossRate)}</td>
          <ValueCell cents={totalLossCents} largestCents={largestCents} />
        </tr>
      ))}
    </LossTable>
  );
}

export function CustomerLossTable({
  customers,
  records,
}: {
  customers: Customer[];
  records: DeliveryRecord[];
}) {
  const { messages, format } = useLocalization();
  const text = messages.losses;
  const rows = customers
    .map((customer) => ({ customer, ...customerLoss(records, customer.id) }))
    .toSorted((a, b) => b.salesLossCents - a.salesLossCents);
  const largestCents = rows[0]?.salesLossCents ?? 0;
  return (
    <LossTable
      id="by-customer"
      title={text.byCustomerTitle}
      subject={text.customer}
      rates={[[text.sales, text.ofDispatched]]}
    >
      {rows.map(({ customer, salesLossRate, salesLossCents }) => (
        <tr key={customer.id}>
          <th scope="row">{customer.shortName}</th>
          <td>{format.percent(salesLossRate)}</td>
          <ValueCell cents={salesLossCents} largestCents={largestCents} />
        </tr>
      ))}
    </LossTable>
  );
}

type LossTableProps = {
  id: string;
  title: string;
  subject: string;
  rates: [name: string, share: string][];
  children: ReactNode;
};

function LossTable({ id, title, subject, rates, children }: LossTableProps) {
  const { losses } = useLocalization().messages;
  return (
    <Panel aria-labelledby={id}>
      <h2 id={id} className="px-4 pt-4 pb-2.5 text-section font-semibold">
        {title}
      </h2>
      <table aria-labelledby={id} className="data-table">
        <thead>
          <tr className="*:h-12!">
            <th scope="col">{subject}</th>
            {rates.map(([name, share]) => (
              <th key={name} scope="col">
                {name}
                <span className="block font-normal max-sheet:sr-only">{share}</span>
              </th>
            ))}
            <th scope="col">{losses.value}</th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </Panel>
  );
}

function ValueCell({ cents, largestCents }: { cents: number; largestCents: number }) {
  const { format } = useLocalization();
  return (
    <td className="whitespace-nowrap">
      <span className="flex items-center justify-end gap-3">
        <span aria-hidden="true" className="w-14 max-sheet:hidden">
          <span
            className="block h-1.5 min-w-px rounded-mark bg-bar forced-color-adjust-none"
            style={{ width: `${shareOf(cents, largestCents) * 100}%` }}
          />
        </span>
        <span className="min-w-18">{format.price(cents)}</span>
      </span>
    </td>
  );
}

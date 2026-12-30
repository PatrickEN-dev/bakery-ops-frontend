import { BatchMarks } from "@/components/marks";
import { Panel } from "@/components/panel";
import { ProductSheet, totalTextStyle } from "@/components/product-sheet";
import { groupBySegment } from "@/domain/catalog";
import { totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { BatchCount, OrderQuantity, ProductDetail, type OrderRow, type OrderViewProps } from "./order-quantity";

export function OrderSheet({ rows, customers, isOpen, onChange }: OrderViewProps) {
  const { messages, format } = useLocalization();
  const text = messages.nextBake;
  const figure = totalTextStyle(rows);
  return (
    <Panel>
      <ProductSheet
        label={text.tableLabel}
        columns={rows.map((row) => ({ product: row.product, detail: <ProductDetail row={row} /> }))}
        totalLabel={text.total}
        summary={
          <>
            <tr className="*:h-8">
              <th scope="row" className="font-semibold">
                {text.toBake}
              </th>
              {rows.map(({ product, units }) => (
                <td key={product.id} className={figure}>
                  {format.units(units)}
                </td>
              ))}
              <td className={figure}>{format.units(totalUnits(rows))}</td>
            </tr>
            <tr className="text-note text-soft *:h-14 *:pt-1 *:align-top roomy:*:h-11">
              <th scope="row" className="text-body font-normal">
                {text.batches}
              </th>
              {rows.map((row) => (
                <td key={row.product.id}>
                  <BatchMarks batches={row.batches} className="mb-1 justify-end" />
                  <BatchCount row={row} />
                </td>
              ))}
              <td />
            </tr>
          </>
        }
      >
        {groupBySegment(customers).map(({ segment, customers: segmentCustomers }) => (
          <tbody key={segment}>
            <tr className="section-row">
              <th scope="rowgroup" colSpan={rows.length + 2}>
                {messages.segments[segment]}
              </th>
            </tr>
            {segmentCustomers.map((customer) => (
              <tr key={customer.id} className="entry-row">
                <th scope="row">{customer.shortName}</th>
                {rows.map((row) => (
                  <td key={row.product.id}>
                    <OrderQuantity row={row} customer={customer} look="cell" isOpen={isOpen} onChange={onChange} />
                  </td>
                ))}
                <td className="text-soft">{format.units(unitsFor(rows, customer.id))}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </ProductSheet>
    </Panel>
  );
}

function unitsFor(rows: OrderRow[], customerId: string): number {
  const orders = rows.flatMap((row) => row.orders);
  return totalUnits(orders.filter((order) => order.customerId === customerId));
}

import { cn } from "cn";
import { SegmentScale } from "@/components/segment-scale";
import type { Customer } from "@/domain/catalog";
import { useLocalization } from "@/i18n/localization-provider";
import { BatchCount, OrderQuantity, ProductDetail, type OrderViewProps } from "./order-rows";

const planeCell = "sticky z-1 bg-yolk";
const totalCell = `${planeCell} left-0 text-right text-title font-bold font-stretch-75%`;
const productCell = `${planeCell} left-28 pl-4 text-left`;

export function OrderSheet({ rows, customers, isOpen, onChange }: OrderViewProps) {
  const { messages, format } = useLocalization();
  const text = messages.nextBake;
  const longestBatches = Math.max(...rows.map(({ batches }) => batches));
  const segments = [...new Set(customers.map(({ segment }) => segment))];
  const startsSegment = (customer: Customer, index: number) =>
    customer.segment !== customers[index - 1]?.segment;
  const customerCell = (customer: Customer, index: number) =>
    cn("text-right last:pr-8", startsSegment(customer, index) ? "pl-6" : "pl-2");
  const totalUnits = rows.reduce((total, { units }) => total + units, 0);

  return (
    <div className="overflow-x-auto">
      <table
        aria-label={text.tableLabel}
        style={{ "--customers": customers.length }}
        className="w-[calc(var(--spacing-plane)+var(--column)*var(--customers)+44px)] table-fixed [--column:clamp(64px,calc((100cqw-var(--spacing-plane)-44px)/var(--customers)),112px)]"
      >
        <colgroup>
          <col className="w-28" />
          <col className="w-50" />
          <col className="w-21" />
          <col className="w-39" />
          {customers.map((customer, index) => (
            <col
              key={customer.id}
              className={cn(
                startsSegment(customer, index) ? "w-[calc(var(--column)+10px)]" : "w-[calc(var(--column)-6px)]",
                index === customers.length - 1 && "w-[calc(var(--column)+22px)]",
              )}
            />
          ))}
        </colgroup>
        <thead className="text-note">
          <tr className="text-ink-soft">
            <td colSpan={4} className={`${planeCell} left-0`} />
            {segments.map((segment) => (
              <th
                key={segment}
                scope="colgroup"
                colSpan={customers.filter((customer) => customer.segment === segment).length}
                className="pl-6 text-left font-normal"
              >
                {messages.segments[segment]}
              </th>
            ))}
          </tr>
          <tr className="h-11 align-bottom font-stretch-88% *:pb-2 *:font-semibold">
            <th scope="col" className={`${planeCell} left-0 text-right`}>
              {text.toBake}
            </th>
            <th scope="col" className={productCell}>
              {text.product}
            </th>
            <th scope="colgroup" colSpan={2} className={`${planeCell} left-78 text-left`}>
              {text.batches}
            </th>
            {customers.map((customer, index) => (
              <th key={customer.id} scope="col" className={customerCell(customer, index)}>
                <span className="block pr-1.5 text-balance">{customer.shortName}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.product.id} className="h-12">
              <td className={totalCell}>{format.units(row.units)}</td>
              <th scope="row" className={`${productCell} text-product font-semibold`}>
                <span className="block">{row.product.name}</span>
                <ProductDetail row={row} />
              </th>
              <td className={`${planeCell} left-78`}>
                <BatchCount row={row} />
              </td>
              <td className={`${planeCell} left-99 pr-6 pl-3`}>
                <SegmentScale value={row.batches} longest={longestBatches} />
              </td>
              {customers.map((customer, index) => (
                <td key={customer.id} className={customerCell(customer, index)}>
                  <OrderQuantity
                    row={row}
                    customer={customer}
                    isOpen={isOpen}
                    onChange={onChange}
                    className="w-full"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-15 *:border-t-2 *:border-ink">
            <td className={totalCell}>{format.units(totalUnits)}</td>
            <th scope="row" colSpan={3} className={`${productCell} text-product font-normal`}>
              {text.unitsForCustomers(customers.length)}
            </th>
            {customers.map((customer, index) => (
              <td key={customer.id} className={customerCell(customer, index)}>
                <span className="pr-1.5 font-semibold">
                  {format.units(
                    rows
                      .flatMap(({ orders }) => orders)
                      .filter(({ customerId }) => customerId === customer.id)
                      .reduce((total, { units }) => total + units, 0),
                  )}
                </span>
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

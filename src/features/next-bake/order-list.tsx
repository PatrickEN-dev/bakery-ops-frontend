import { Chevron } from "@/components/chevron";
import { SegmentScale } from "@/components/segment-scale";
import { useLocalization } from "@/i18n/localization-provider";
import { BatchCount, OrderQuantity, ProductDetail, type OrderViewProps } from "./order-rows";

const totalText = "text-right text-title-compact font-bold font-stretch-75%";

export function OrderList({ rows, customers, isOpen, onChange }: OrderViewProps) {
  const { messages, format } = useLocalization();
  const longestBatches = Math.max(...rows.map(({ batches }) => batches));
  const totalUnits = rows.reduce((total, { units }) => total + units, 0);
  return (
    <div>
      {rows.map((row) => (
        <details key={row.product.id} className="group">
          <summary className="sticky top-0 z-1 grid min-h-15 cursor-pointer list-none grid-cols-[68px_1fr_12px] items-center gap-x-3 gap-y-1 bg-yolk px-4 py-2 -outline-offset-4 [&::-webkit-details-marker]:hidden">
            <span className={`row-span-2 ${totalText}`}>{format.units(row.units)}</span>
            <span className="text-product font-semibold">
              {row.product.name} <ProductDetail row={row} />
            </span>
            <Chevron className="row-span-2" />
            <span className="col-start-2 flex max-w-80 items-center justify-between gap-3">
              <SegmentScale value={row.batches} longest={longestBatches} className="h-3 flex-1" />
              <BatchCount row={row} />
            </span>
          </summary>
          <ul className="px-4 pt-2 pb-4">
            {customers.map((customer) => (
              <li key={customer.id} className="flex h-12 items-center justify-between gap-4">
                <span>{customer.name}</span>
                <OrderQuantity row={row} customer={customer} isOpen={isOpen} onChange={onChange} />
              </li>
            ))}
          </ul>
        </details>
      ))}
      <p className="grid grid-cols-[68px_1fr] items-center gap-x-3 border-t-2 border-ink bg-yolk px-4 py-2.5 text-product">
        <span className={totalText}>{format.units(totalUnits)}</span>
        {messages.nextBake.unitsForCustomers(customers.length)}
      </p>
    </div>
  );
}

import { Disclosure } from "@/components/disclosure";
import { BatchMarks } from "@/components/marks";
import { Panel } from "@/components/panel";
import { groupBySegment } from "@/domain/catalog";
import { totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { BatchCount, OrderQuantity, ProductDetail, type OrderViewProps } from "./order-quantity";

export function OrderList({ rows, customers, isOpen, onChange }: OrderViewProps) {
  const { messages, format } = useLocalization();
  const text = messages.nextBake;
  return (
    <Panel aria-label={text.tableLabel}>
      {rows.map((row) => (
        <Disclosure
          key={row.product.id}
          title={
            <>
              {row.product.name}{" "}
              <small className="text-note font-normal text-soft">
                <ProductDetail row={row} />
              </small>
            </>
          }
          figure={format.units(row.units)}
          detail={<BatchMarks batches={row.batches} />}
          figureDetail={<BatchCount row={row} />}
        >
          {groupBySegment(customers).map(({ segment, customers: segmentCustomers }) => (
            <div key={segment} className="border-t border-line-soft">
              <p className="px-4 pt-3 text-note text-soft">{messages.segments[segment]}</p>
              <ul aria-label={messages.segments[segment]}>
                {segmentCustomers.map((customer) => (
                  <li
                    key={customer.id}
                    className="flex min-h-14 items-center justify-between gap-3 border-t border-line-soft px-4 first:border-t-0"
                  >
                    <span>{customer.shortName}</span>
                    <OrderQuantity row={row} customer={customer} look="box" isOpen={isOpen} onChange={onChange} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Disclosure>
      ))}
      <p className="flex items-baseline justify-between border-t border-line bg-tint px-4 py-3">
        {text.total}
        <span className="text-result font-semibold">{format.units(totalUnits(rows))}</span>
      </p>
    </Panel>
  );
}

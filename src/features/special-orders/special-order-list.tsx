import { cn } from "@/components/cn";
import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import { findById, type Product } from "@/domain/catalog";
import type { SpecialOrder } from "@/domain/special-order";
import type { Supply } from "@/domain/supply";
import { useLocalization } from "@/i18n/localization-provider";
import { describeSupply, needsAttention } from "./describe-supply";

export type SuppliedOrder = { order: SpecialOrder; supply: Supply; canChange: boolean };

type SpecialOrderListProps = { orders: SuppliedOrder[]; products: Product[] };

export function SpecialOrderList({ orders, products }: SpecialOrderListProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.specialOrders;
  return (
    <RowList aria-label={text.listLabel} className="@container">
      {orders.map(({ order: { id, customerName, deliveryDate, items, usualOrder }, supply, canChange }) => (
        <li key={id}>
          <ItemRow
            item={id}
            action={canChange ? "change" : "see"}
            className="grid min-h-19 content-center gap-x-5 py-3 @min-[38rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]"
          >
            <span className="font-medium wrap-anywhere">
              {customerName}{" "}
              {usualOrder?.isReplaced && (
                <span className="font-normal text-soft">{messages.orderPlanning.usualOrder.insteadNote} </span>
              )}
            </span>
            <span className="@min-[38rem]:row-span-2 @min-[38rem]:self-center">
              {format.dateInSentence(deliveryDate)}{" "}
            </span>
            <span className="text-soft @min-[38rem]:col-start-1 @min-[38rem]:row-start-2">
              {items
                .map(({ productId, units }) => text.itemUnits(findById(products, productId).name, format.units(units)))
                .join(", ")}{" "}
            </span>
            <span
              className={cn(
                "font-medium text-balance @min-[38rem]:col-start-3 @min-[38rem]:row-span-2 @min-[38rem]:row-start-1 @min-[38rem]:self-center",
                needsAttention(supply) && "text-alert",
              )}
            >
              {describeSupply(localization, supply, products)}
            </span>
          </ItemRow>
        </li>
      ))}
    </RowList>
  );
}

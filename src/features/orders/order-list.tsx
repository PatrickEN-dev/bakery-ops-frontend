import { cn } from "@/components/cn";
import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import type { ProductionRun } from "@/domain/production-run";
import { isSpecial, type SpecialOrder } from "@/domain/special-order";
import type { CustomerOrder } from "@/domain/usual-orders";
import { describeTrend } from "@/i18n/describe-trend";
import { useLocalization } from "@/i18n/localization-provider";
import { describeShippedChange, type OrderGroup } from "./order-groups";

type OrderListProps = {
  label: string;
  groups: OrderGroup[];
  customers: CustomerOrder[];
  specialOrders: SpecialOrder[];
  run: ProductionRun;
};

export function OrderList({ label, groups, customers, specialOrders, run }: OrderListProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  return (
    <RowList aria-label={label} className="@container">
      {groups.map((group) => {
        const { id, name, detail, units, originalUnits } = group;
        const shippedChange = describeShippedChange(localization, run, group);
        const customer = customers.find(({ customerId }) => customerId === id);
        return (
          <li key={id}>
            <ItemRow
              item={id}
              action={run.stage === "open" ? "change" : "see"}
              className={cn(
                "grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 py-2 sheet:gap-x-4 @min-[34rem]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_6rem]",
                customer && "@min-[54rem]:grid-cols-[minmax(0,1.4fr)_9rem_minmax(0,1fr)_6rem]",
              )}
            >
              <span className="flex flex-wrap items-center gap-x-2 font-medium @max-[34rem]:row-start-1 @max-[34rem]:self-end">
                {name}
                {units !== originalUnits && (
                  <span className="rounded-field bg-butter px-1.5 py-0.5 text-note">
                    {messages.previously(format.units(originalUnits))}
                  </span>
                )}
              </span>{" "}
              {customer && <span className="text-soft @max-[54rem]:hidden">{detail} </span>}
              <span className="text-soft @max-[34rem]:row-start-2 @max-[34rem]:self-start @max-[34rem]:text-note">
                {shippedChange ? (
                  <span className="font-medium text-ink">{shippedChange}</span>
                ) : (
                  ((customer && (
                    <UsualOrder
                      customer={customer}
                      isSpecialOrder={isSpecial({ customerId: id }, specialOrders)}
                      isReplaced={group.lines.some(({ order }) => order.replacedUnits !== undefined)}
                    />
                  )) ??
                  detail)
                )}
              </span>{" "}
              <span className="text-right text-result font-semibold @max-[34rem]:col-start-2 @max-[34rem]:row-span-2 @max-[34rem]:row-start-1">
                {format.units(units)}
              </span>
            </ItemRow>
          </li>
        );
      })}
    </RowList>
  );
}

type UsualOrderProps = { customer: CustomerOrder; isSpecialOrder: boolean; isReplaced: boolean };

function UsualOrder({ customer, isSpecialOrder, isReplaced }: UsualOrderProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const { usualUnits, difference, isUnusual } = customer;
  if (isSpecialOrder) return messages.orders.specialOrder;
  if (isReplaced) return messages.orderPlanning.usualOrder.replaced;
  if (usualUnits === null) return messages.customerForm.isNew;
  const usual = messages.orders.usual(format.units(usualUnits));
  if (!difference || !isUnusual) return usual;
  return (
    <>
      {usual}, <span className="font-medium text-ink">{describeTrend(localization, difference)}</span>
    </>
  );
}

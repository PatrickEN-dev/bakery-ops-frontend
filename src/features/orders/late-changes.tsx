import { useSuspenseQuery } from "@tanstack/react-query";
import { nightFloorQuery } from "@/api/queries";
import type { Customer } from "@/domain/catalog";
import { lateChangesByCustomer } from "@/domain/order-deadline";
import type { SpecialOrder } from "@/domain/special-order";
import { useLocalization } from "@/i18n/localization-provider";
import { nameOfReceiver } from "@/i18n/name-of-receiver";

type LateChangesProps = { customers: readonly Customer[]; specialOrders: SpecialOrder[] };

export function LateChanges({ customers, specialOrders }: LateChangesProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.returns.orders;
  const { data: floor } = useSuspenseQuery(nightFloorQuery);
  const changes = lateChangesByCustomer(floor.lateOrders);
  if (changes.length === 0) return null;
  const described = changes.map(({ customerId, units }) => {
    const name = nameOfReceiver(localization, customerId, customers, specialOrders);
    return units === 0 ? name : text.changeOf(name, `${units > 0 ? "+" : ""}${format.units(units)}`);
  });
  return <p className="mb-3 px-1 text-soft sheet:px-0">{text.changedLate(format.list(described))}</p>;
}

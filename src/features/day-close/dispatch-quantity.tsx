import { NumberField } from "@/components/number-field";
import type { Customer, Product } from "@/domain/catalog";
import { MAX_UNITS, type Order } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

export type DispatchRow = {
  product: Product;
  deliveries: { order: Order; units: number }[];
  producedUnits: number;
  dispatchedUnits: number;
  balance: number;
};

export type DispatchViewProps = {
  rows: DispatchRow[];
  customers: Customer[];
  onDispatch: (order: Order, units: number) => void;
};

type DispatchQuantityProps = Pick<DispatchViewProps, "onDispatch"> & {
  row: DispatchRow;
  customer: Customer;
  look: "box" | "cell";
};

export function DispatchQuantity({ row, customer, look, onDispatch }: DispatchQuantityProps) {
  const { messages } = useLocalization();
  const delivery = row.deliveries.find(({ order }) => order.customerId === customer.id);
  if (!delivery) return null;
  const { order, units } = delivery;
  return (
    <NumberField
      kind="units"
      look={look}
      label={messages.dayClose.dispatchedLabel(row.product.name, customer.name)}
      value={units}
      maximum={MAX_UNITS}
      isEdited={units !== order.units}
      onCommit={(typed) => onDispatch(order, typed)}
      className={look === "box" ? "w-28" : undefined}
    />
  );
}

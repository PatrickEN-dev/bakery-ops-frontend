import { NumberField } from "@/components/number-field";
import type { Customer, Product } from "@/domain/catalog";
import { MAX_UNITS, type Order } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

export type OrderRow = {
  product: Product;
  orders: Order[];
  units: number;
  originalUnits: number;
  batches: number;
};

export type OrderViewProps = {
  rows: OrderRow[];
  customers: Customer[];
  isOpen: boolean;
  onChange: (order: Order, units: number) => Promise<void>;
};

type OrderQuantityProps = Pick<OrderViewProps, "isOpen" | "onChange"> & {
  row: OrderRow;
  customer: Customer;
  look: "box" | "cell";
};

export function OrderQuantity({ row, customer, look, isOpen, onChange }: OrderQuantityProps) {
  const { messages, format } = useLocalization();
  const order = row.orders.find(({ customerId }) => customerId === customer.id);
  if (!order) return null;
  if (!isOpen) return order.units > 0 ? format.units(order.units) : null;
  return (
    <NumberField
      kind="units"
      look={look}
      label={messages.nextBake.quantityLabel(row.product.name, customer.name)}
      value={order.units}
      maximum={MAX_UNITS}
      blankWhenZero
      isEdited={order.units !== order.originalUnits}
      onCommit={(units) => onChange(order, units)}
      className={look === "box" ? "w-28" : undefined}
    />
  );
}

export function ProductDetail({ row }: { row: OrderRow }) {
  const { messages, format } = useLocalization();
  return row.units === row.originalUnits
    ? messages.nextBake.unitGrams(row.product.bakedGrams)
    : `${messages.nextBake.was} ${format.units(row.originalUnits)}`;
}

export function BatchCount({ row }: { row: OrderRow }) {
  const { format } = useLocalization();
  return (
    <>
      {format.batches(row.batches)}{" "}
      <span className="whitespace-nowrap">× {format.units(row.product.recipe.yieldUnits)}</span>
    </>
  );
}

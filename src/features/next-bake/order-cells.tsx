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
  className?: string;
};

export function OrderQuantity({ row, customer, isOpen, onChange, className }: OrderQuantityProps) {
  const { messages, format } = useLocalization();
  const order = row.orders.find(({ customerId }) => customerId === customer.id);
  if (!order) return null;
  if (!isOpen) return order.units > 0 ? <span className="px-1.5">{format.units(order.units)}</span> : null;
  return (
    <NumberField
      kind="units"
      label={messages.nextBake.quantityLabel(row.product.name, customer.name)}
      value={order.units}
      maximum={MAX_UNITS}
      blankWhenZero
      isEdited={order.units !== order.originalUnits}
      onCommit={(units) => onChange(order, units)}
      className={className}
    />
  );
}

export function ProductDetail({ row }: { row: OrderRow }) {
  const { messages, format } = useLocalization();
  return (
    <small className="text-note font-normal text-ink-on-yolk">
      {messages.nextBake.unitGrams(row.product.bakedGrams)}
      {row.units !== row.originalUnits && (
        <>
          , {messages.nextBake.was} <s>{format.units(row.originalUnits)}</s>
        </>
      )}
    </small>
  );
}

export function BatchCount({ row }: { row: OrderRow }) {
  const { format } = useLocalization();
  return (
    <span className="min-w-22 text-right text-note whitespace-nowrap text-ink-on-yolk sheet:text-left">
      <b className="text-body font-semibold text-ink">{format.batches(row.batches)}</b> ×{" "}
      {format.units(row.product.recipe.yieldUnits)}
    </span>
  );
}

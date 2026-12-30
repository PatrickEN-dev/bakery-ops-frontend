import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { UnitsTotal } from "@/components/side-panel/units-total";
import { findById, type Product } from "@/domain/catalog";
import { useLocalization } from "@/i18n/localization-provider";
import { describeSupply } from "./describe-supply";
import type { SuppliedOrder } from "./special-order-list";

type SpecialOrderDetailProps = SuppliedOrder & { products: Product[] };

export function SpecialOrderDetail({ order, supply, products }: SpecialOrderDetailProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  return (
    <SidePanel
      title={order.customerName}
      description={
        supply.kind === "in-production" ? messages.specialOrders.locked : describeSupply(localization, supply, products)
      }
    >
      <PanelBody isReadOnly>
        <UnitsTotal quantities={order.items} products={products} />
        <ul className="divide-y divide-line-soft">
          {order.items.map(({ productId, units }) => (
            <li key={productId} className="flex min-h-13 items-center justify-between gap-4">
              {findById(products, productId).name}
              <b>{format.units(units)}</b>
            </li>
          ))}
        </ul>
      </PanelBody>
    </SidePanel>
  );
}

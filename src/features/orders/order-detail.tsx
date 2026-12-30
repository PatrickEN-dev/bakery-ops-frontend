import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { UnitsTotal } from "@/components/side-panel/units-total";
import type { Product } from "@/domain/catalog";
import { orderKey, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { originalQuantities, shippedLines, type OrderGroup } from "./order-groups";

type OrderDetailProps = { group: OrderGroup; run: ProductionRun; products: Product[] };

export function OrderDetail({ group, run, products }: OrderDetailProps) {
  const { messages, format } = useLocalization();
  const shipped = shippedLines(run, group);
  const lines = (shipped ?? group.lines.map((line) => ({ ...line, shippedUnits: line.order.units })))
    .map(({ order, name, shippedUnits }) => ({
      key: orderKey(order),
      productId: order.productId,
      name,
      orderedUnits: order.units,
      units: shippedUnits,
    }))
    .filter(({ units, orderedUnits }) => units > 0 || orderedUnits > 0);
  return (
    <SidePanel title={group.name} description={shipped ? messages.orders.shipped : group.detail}>
      <PanelBody isReadOnly>
        <UnitsTotal
          quantities={lines}
          previousQuantities={shipped ? lines : originalQuantities(group)}
          products={products}
        />
        <ul className="divide-y divide-line-soft">
          {lines.map(({ key, name, units, orderedUnits }) => (
            <li key={key} className="flex min-h-13 items-center justify-between gap-4">
              <span>
                {name}
                {units !== orderedUnits && (
                  <span className="block text-note text-soft">
                    {messages.production.orderedUnits(format.units(orderedUnits))}
                  </span>
                )}
              </span>
              <b>{format.units(units)}</b>
            </li>
          ))}
        </ul>
      </PanelBody>
    </SidePanel>
  );
}

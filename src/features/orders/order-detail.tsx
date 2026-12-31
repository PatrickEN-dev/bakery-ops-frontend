import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { UnitsTotal } from "@/components/side-panel/units-total";
import type { Product } from "@/domain/catalog";
import { orderKey, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { originalQuantities, shippedLines, type DescribeUsualSale, type OrderGroup } from "./order-groups";

type OrderDetailProps = {
  group: OrderGroup;
  run: ProductionRun;
  products: Product[];
  describeUsualSale: DescribeUsualSale;
};

export function OrderDetail({ group, run, products, describeUsualSale }: OrderDetailProps) {
  const { messages, format } = useLocalization();
  const shipped = shippedLines(run, group);
  const allLines = (shipped ?? group.lines.map((line) => ({ ...line, shippedUnits: line.order.units }))).map(
    ({ order, name, shippedUnits }) => ({
      key: orderKey(order),
      productId: order.productId,
      name,
      orderedUnits: order.units,
      units: shippedUnits,
      note: [
        shippedUnits !== order.units && messages.production.orderedUnits(format.units(order.units)),
        describeUsualSale([order]),
      ]
        .filter(Boolean)
        .join(", "),
    }),
  );
  const lines = allLines.filter(({ units, orderedUnits }) => units > 0 || orderedUnits > 0);
  return (
    <SidePanel title={group.name} description={shipped ? messages.orders.shipped : group.detail}>
      <PanelBody isReadOnly>
        <UnitsTotal
          quantities={allLines}
          previousQuantities={shipped ? allLines : originalQuantities(group)}
          products={products}
          note={describeUsualSale(group.lines.map(({ order }) => order))}
        />
        <ul className="item-cards *:px-3.5">
          {lines.map(({ key, name, units, note }) => (
            <li key={key} className="flex min-h-13 items-center justify-between gap-4">
              <span>
                {name}
                {note && <span className="block text-note text-soft">{note}</span>}
              </span>
              <b>{format.units(units)}</b>
            </li>
          ))}
        </ul>
      </PanelBody>
    </SidePanel>
  );
}

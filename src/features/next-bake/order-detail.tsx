import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { UnitsTotal } from "@/components/side-panel/units-total";
import { orderKey } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import type { OrderGroup } from "./order-groups";

export function OrderDetail({ group }: { group: OrderGroup }) {
  const { format } = useLocalization();
  return (
    <SidePanel title={group.name} description={group.detail}>
      <PanelBody>
        <UnitsTotal units={group.units} previousUnits={group.originalUnits} />
        <ul className="divide-y divide-line-soft">
          {group.lines
            .filter(({ order }) => order.units > 0)
            .map(({ order, name }) => (
              <li key={orderKey(order)} className="flex min-h-13 items-center justify-between gap-4">
                {name}
                <b>{format.units(order.units)}</b>
              </li>
            ))}
        </ul>
      </PanelBody>
    </SidePanel>
  );
}

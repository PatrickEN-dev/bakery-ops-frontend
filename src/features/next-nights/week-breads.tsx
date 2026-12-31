import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { breadsOfNights, type BakeNight } from "@/domain/bake-nights";
import { findById, type Product } from "@/domain/catalog";
import { totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

export const WEEK = "week";

type WeekBreadsProps = { nights: BakeNight[]; products: Product[] };

export function WeekBreadsRow({ nights, products }: WeekBreadsProps) {
  const { messages, format } = useLocalization();
  const units = totalUnits(breadsOfNights(nights, products));
  if (units === 0) return null;
  return (
    <RowList className="mt-1.5">
      <li>
        <ItemRow item={WEEK} action="see" className="py-3 font-medium">
          {messages.orderPlanning.week.total(format.units(units), nights.length)}
        </ItemRow>
      </li>
    </RowList>
  );
}

export function WeekBreadsPanel({ nights, products }: WeekBreadsProps) {
  const { messages, format } = useLocalization();
  const text = messages.orderPlanning.week;
  const breads = breadsOfNights(nights, products);
  return (
    <SidePanel title={text.title} description={text.total(format.units(totalUnits(breads)), nights.length)}>
      <PanelBody isReadOnly>
        <ul aria-label={text.title} className="item-cards *:px-3.5">
          {breads.map(({ productId, units }) => (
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

import { ItemRow } from "@/components/side-panel/item-row";
import { useLocalization } from "@/i18n/localization-provider";
import type { OrderGroup } from "./order-groups";

type OrderListProps = { label: string; groups: OrderGroup[]; isOpen: boolean };

export function OrderList({ label, groups, isOpen }: OrderListProps) {
  const { messages, format } = useLocalization();
  return (
    <ul aria-label={label} className="divide-y divide-line-soft overflow-hidden rounded-panel bg-white">
      {groups.map(({ id, name, detail, units, originalUnits }) => (
        <li key={id}>
          <ItemRow
            item={id}
            action={isOpen ? "change" : "see"}
            className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sheet:grid-cols-[minmax(0,1fr)_7rem_6rem]"
          >
            <span className="flex flex-wrap items-center gap-x-2 font-medium max-sheet:row-start-1 max-sheet:self-end">
              {name}
              {units !== originalUnits && (
                <span className="rounded-field bg-butter px-1.5 py-0.5 text-note">
                  {messages.previously(format.units(originalUnits))}
                </span>
              )}
            </span>
            <span className="text-note text-soft max-sheet:row-start-2 max-sheet:self-start sheet:text-body">
              {detail}
            </span>
            <span className="text-right text-result font-semibold max-sheet:col-start-2 max-sheet:row-span-2 max-sheet:row-start-1">
              {format.units(units)}
            </span>
          </ItemRow>
        </li>
      ))}
    </ul>
  );
}

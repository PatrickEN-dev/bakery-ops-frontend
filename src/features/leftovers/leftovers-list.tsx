import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import type { CustomerLeftovers } from "@/domain/leftovers";
import { totalUnits } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

export type NamedLeftovers = CustomerLeftovers & { name: string; defectiveUnits: number };

export function LeftoversList({ customers }: { customers: NamedLeftovers[] }) {
  const { messages, format } = useLocalization();
  const text = messages.leftovers;
  return (
    <>
      <p aria-hidden="true" className="mb-1 pr-11.5 text-right text-note text-soft sheet:pr-14.5">
        {text.unitsLeft}
      </p>
      <RowList aria-label={text.listLabel}>
        {customers.map(({ customerId, name, received, items, defectiveUnits }) => (
          <li key={customerId}>
            <ItemRow
              item={customerId}
              action="change"
              className="grid min-h-15 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2 sheet:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_9rem]"
            >
              <span className="font-medium max-sheet:self-end">{name} </span>
              <span className="text-soft max-sheet:row-start-2 max-sheet:self-start max-sheet:text-note">
                {text.received(format.units(totalUnits(received)))}{" "}
              </span>
              <span className="text-right max-sheet:col-start-2 max-sheet:row-span-2 max-sheet:row-start-1">
                {items ? (
                  <>
                    <span className="text-result font-semibold">
                      <span className="sr-only">{text.unitsLeft} </span>
                      {format.units(totalUnits(items))}{" "}
                    </span>
                    {defectiveUnits > 0 && (
                      <span className="block text-note text-soft">
                        {messages.returns.defect.withDefect(format.units(defectiveUnits))}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="rounded-field bg-item-on-white px-1.5 py-0.5 text-note whitespace-nowrap">
                    {text.noAnswer}
                  </span>
                )}
              </span>
            </ItemRow>
          </li>
        ))}
      </RowList>
    </>
  );
}

import { useState } from "react";
import { Panel } from "@/components/panel";
import { findById, type Catalog } from "@/domain/catalog";
import type { StockMovement } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";

const RECENT_MOVEMENTS = 10;

type MovementTableProps = { catalog: Catalog; movements: StockMovement[] };

export function MovementTable({ catalog, movements }: MovementTableProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const [showsAll, setShowsAll] = useState(false);
  const visibleMovements = showsAll ? movements : movements.slice(0, RECENT_MOVEMENTS);

  function describe(movement: StockMovement) {
    return "ingredientId" in movement
      ? {
          item: findById(catalog.ingredients, movement.ingredientId).name,
          quantity: text.kilograms(format.kilograms(movement.grams)),
        }
      : {
          item: findById(catalog.products, movement.productId).name,
          quantity: messages.unitCount(Math.abs(movement.units), format.units(movement.units)),
        };
  }

  return (
    <Panel aria-labelledby="movements">
      <h2 id="movements" className="px-4 pt-4 pb-3 text-section font-semibold">
        {text.movementsTitle}
      </h2>
      <table aria-label={text.movementsLabel} className="data-table">
        <thead>
          <tr>
            <th scope="col" className="max-sheet:hidden">
              {text.moment}
            </th>
            <th scope="col" className="align-start max-sheet:hidden">
              {text.kind}
            </th>
            <th scope="col" className="align-start max-sheet:pl-4">
              {text.item}
            </th>
            <th scope="col">{text.quantity}</th>
            <th scope="col">{text.value}</th>
          </tr>
        </thead>
        <tbody>
          {visibleMovements.map((movement) => {
            const { item, quantity } = describe(movement);
            const moment = format.moment(movement.occurredAt);
            return (
              <tr key={movement.id} className="max-sheet:*:h-14">
                <td className="whitespace-nowrap text-soft max-sheet:hidden">{moment}</td>
                <td className="align-start max-sheet:hidden">{text.kinds[movement.kind]}</td>
                <td className="align-start max-sheet:pl-4">
                  {item}
                  <small className="block text-note text-soft sheet:hidden">
                    {text.kinds[movement.kind]}, {moment}
                  </small>
                </td>
                <td className="whitespace-nowrap">{quantity}</td>
                <td className="whitespace-nowrap">{format.price(movement.valueCents)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {movements.length > RECENT_MOVEMENTS && (
        <button
          type="button"
          onClick={() => setShowsAll(!showsAll)}
          className="flex h-11 w-full items-center rounded-b-panel border-t border-line-soft px-4 font-medium text-accent -outline-offset-2 hover:bg-tint hover:text-accent-deep"
        >
          {showsAll ? text.showRecent(RECENT_MOVEMENTS) : text.showAll(movements.length)}
        </button>
      )}
    </Panel>
  );
}

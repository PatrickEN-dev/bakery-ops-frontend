import { useState } from "react";
import { Button } from "@/components/button";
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
    <section aria-labelledby="movements" className="px-4 pt-12 sheet:px-8">
      <h2 id="movements" className="text-section font-bold">
        {text.movementsTitle}
      </h2>
      <table aria-label={text.movementsLabel} className="mt-3 w-full max-w-260">
        <thead>
          <tr className="h-8 text-left align-top text-note font-stretch-88% *:font-semibold">
            <th scope="col" className="hidden sheet:table-cell">
              {text.moment}
            </th>
            <th scope="col">{text.kind}</th>
            <th scope="col">{text.item}</th>
            <th scope="col" className="text-right">
              {text.quantity}
            </th>
            <th scope="col" className="hidden text-right sheet:table-cell">
              {text.value}
            </th>
          </tr>
        </thead>
        <tbody>
          {visibleMovements.map((movement) => {
            const { item, quantity } = describe(movement);
            return (
              <tr key={movement.id} className="h-12 sheet:h-9">
                <td className="hidden text-ink-soft sheet:table-cell">{format.moment(movement.occurredAt)}</td>
                <td>
                  {text.kinds[movement.kind]}
                  <span className="block text-note text-ink-soft sheet:hidden">
                    {format.moment(movement.occurredAt)}
                  </span>
                </td>
                <td>{item}</td>
                <td className="text-right whitespace-nowrap">{quantity}</td>
                <td className="hidden text-right sheet:table-cell">{format.price(movement.valueCents)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {movements.length > RECENT_MOVEMENTS && (
        <Button variant="link" className="mt-3" onClick={() => setShowsAll(!showsAll)}>
          {showsAll ? text.showRecent(RECENT_MOVEMENTS) : text.showAll(movements.length)}
        </Button>
      )}
    </section>
  );
}

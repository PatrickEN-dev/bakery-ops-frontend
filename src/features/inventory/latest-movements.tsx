import type { Supplier } from "@/domain/catalog";
import type { StockMovement } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { describeMovement } from "./describe-lot";

const LATEST_MOVEMENTS = 4;

type LatestMovementsProps = { movements: StockMovement[]; suppliers: Supplier[]; ingredientId: string };

export function LatestMovements({ movements, suppliers, ingredientId }: LatestMovementsProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const latest = movements
    .filter((movement) => "ingredientId" in movement)
    .filter((movement) => movement.ingredientId === ingredientId)
    .slice(0, LATEST_MOVEMENTS);
  if (latest.length === 0) return null;
  return (
    <>
      <h3 className="mt-6 mb-2 font-semibold">{text.latestMovements}</h3>
      <ul className="item-cards *:px-3.5">
        {latest.map((movement) => (
          <li key={movement.id} className="flex min-h-13 items-center justify-between gap-4">
            <span>
              {describeMovement(localization, movement, suppliers)}
              <span className="block text-note text-soft">{format.moment(movement.occurredAt)}</span>
            </span>
            {messages.kilograms(format.kilograms(movement.grams))}
          </li>
        ))}
      </ul>
    </>
  );
}

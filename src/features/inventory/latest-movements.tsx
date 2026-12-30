import type { StockMovement } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";

const LATEST_MOVEMENTS = 4;

type LatestMovementsProps = { movements: StockMovement[]; ingredientId: string };

export function LatestMovements({ movements, ingredientId }: LatestMovementsProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const latest = movements
    .filter((movement) => "ingredientId" in movement)
    .filter((movement) => movement.ingredientId === ingredientId)
    .slice(0, LATEST_MOVEMENTS);
  if (latest.length === 0) return null;
  return (
    <>
      <h3 className="mt-6 mb-1 font-semibold">{text.latestMovements}</h3>
      <ul className="divide-y divide-line-soft">
        {latest.map(({ id, kind, occurredAt, grams }) => (
          <li key={id} className="flex min-h-13 items-center justify-between gap-4">
            <span>
              {text.kinds[kind]}
              <span className="block text-note text-soft">{format.moment(occurredAt)}</span>
            </span>
            {messages.kilograms(format.kilograms(grams))}
          </li>
        ))}
      </ul>
    </>
  );
}

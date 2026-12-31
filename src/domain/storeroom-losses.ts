import { bakeryDateOf, type IsoDate } from "./calendar";
import type { StockLossReason, StockMovement } from "./stock";

export type StoreroomLoss = {
  occurredOn: IsoDate;
  ingredientId: string;
  reason: StockLossReason;
  grams: number;
  lossCents: number;
};

type LossOfReason = Pick<StoreroomLoss, "reason" | "lossCents">;

export function storeroomLosses(movements: readonly StockMovement[]): StoreroomLoss[] {
  const undoneIds = new Set(movements.flatMap((movement) => ("undoes" in movement ? movement.undoes : undefined)));
  return movements.flatMap((movement): StoreroomLoss[] => {
    if (!("ingredientId" in movement) || undoneIds.has(movement.id)) return [];
    const { ingredientId, reason, grams, valueCents, occurredAt } = movement;
    if (reason === undefined || reason === "miscounted") return [];
    return [
      { occurredOn: bakeryDateOf(new Date(occurredAt)), ingredientId, reason, grams: -grams, lossCents: -valueCents },
    ];
  });
}

export function lossesByReason(losses: readonly StoreroomLoss[]): LossOfReason[] {
  return [...new Set(losses.map(({ reason }) => reason))]
    .map((reason) => ({ reason, lossCents: totalLossCents(losses.filter((loss) => loss.reason === reason)) }))
    .toSorted((a, b) => b.lossCents - a.lossCents);
}

export function totalLossCents(losses: readonly StoreroomLoss[]): number {
  return losses.reduce((total, { lossCents }) => total + lossCents, 0);
}

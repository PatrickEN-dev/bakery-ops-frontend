import type { IsoDate } from "@/domain/calendar";
import type { Lot, StockMovement } from "@/domain/stock";
import type { Localization } from "@/i18n/localization";

export function describeExpiry({ messages, format }: Localization, { expiresOn }: Lot, today: IsoDate): string {
  const text = messages.ingredientLots;
  if (expiresOn === null) return text.noExpiry;
  const date = format.dateInSentence(expiresOn);
  return expiresOn < today ? text.expired(date) : text.expires(date);
}

export function describeMovementKind({ messages }: Localization, movement: StockMovement): string {
  const kind = messages.inventory.kinds[movement.kind];
  const reason = "reason" in movement ? movement.reason : undefined;
  return reason ? messages.ingredientLots.countWithReason(kind, messages.ingredientLots.reasons[reason]) : kind;
}

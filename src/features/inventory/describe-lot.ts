import type { BreadMade } from "@/domain/bread-lot";
import type { IsoDate } from "@/domain/calendar";
import type { Supplier } from "@/domain/catalog";
import type { Lot, StockMovement } from "@/domain/stock";
import type { Localization } from "@/i18n/localization";

export function describeExpiry({ messages, format }: Localization, { expiresOn, grams }: Lot, today: IsoDate): string {
  const text = messages.ingredientLots;
  if (expiresOn === null) return text.noExpiry;
  const isOfThisYear = expiresOn.slice(0, 4) === today.slice(0, 4);
  const date = isOfThisYear ? format.dateInSentence(expiresOn) : format.dateWithYear(expiresOn);
  if (grams === 0) return messages.nightHistory.wasGoodUntil(date);
  return expiresOn < today ? text.expired(date) : text.expires(date);
}

export function describeBreadLots({ messages, format }: Localization, { lots }: Pick<BreadMade, "lots">): string {
  const text = messages.nightHistory;
  const isOne = lots.length === 1 && lots.every(({ first, last }) => first === last);
  const spans = lots.map(({ first, last }) => (first === last ? first : text.lotSpan(first, last)));
  return text.breadLots(isOne, format.list(spans));
}

export function describeMovement(
  { messages, format }: Localization,
  movement: StockMovement,
  suppliers: readonly Supplier[],
): string {
  const kind = messages.inventory.kinds[movement.kind];
  if (!("ingredientId" in movement)) return kind;
  const text = messages.storeroom.movements;
  const { reason, supplierId, productionDate } = movement;
  const supplier = suppliers.find(({ id }) => id === supplierId);
  if (supplier) return text.purchaseFrom(supplier.name);
  if (productionDate) return text.pickingFor(format.weekdayInSentence(productionDate));
  return reason ? messages.ingredientLots.countWithReason(kind, messages.ingredientLots.reasons[reason]) : kind;
}

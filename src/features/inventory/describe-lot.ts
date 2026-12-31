import type { IsoDate } from "@/domain/calendar";
import type { Supplier } from "@/domain/catalog";
import type { Lot, StockMovement } from "@/domain/stock";
import type { Localization } from "@/i18n/localization";

export function describeExpiry({ messages, format }: Localization, { expiresOn }: Lot, today: IsoDate): string {
  const text = messages.ingredientLots;
  if (expiresOn === null) return text.noExpiry;
  const isOfThisYear = expiresOn.slice(0, 4) === today.slice(0, 4);
  const date = isOfThisYear ? format.dateInSentence(expiresOn) : format.dateWithYear(expiresOn);
  return expiresOn < today ? text.expired(date) : text.expires(date);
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

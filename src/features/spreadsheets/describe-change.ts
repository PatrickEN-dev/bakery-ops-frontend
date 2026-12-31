import { findById, type Catalog } from "@/domain/catalog";
import type { DataKind, DataTarget } from "@/domain/data-change";
import { PAST_SPECIAL_ORDERS } from "@/domain/history";
import type { Localization } from "@/i18n/localization";

export function describeTarget({ messages, format }: Localization, catalog: Catalog, target: DataTarget): string {
  const { itemOf } = messages.spreadsheets;
  switch (target.kind) {
    case "orders":
      return itemOf(
        findById(catalog.customers, target.customerId).shortName,
        findById(catalog.products, target.productId).name,
      );
    case "plan":
      return itemOf(findById(catalog.products, target.productId).name, format.weekdayAndDate(target.deliveryDate));
    case "stock":
    case "pack-prices":
      return findById(catalog.ingredients, target.ingredientId).name;
    case "sale-prices":
      return findById(catalog.products, target.productId).name;
    case "sales": {
      const { customerId, productId, deliveryDate } = target;
      const customer =
        customerId === PAST_SPECIAL_ORDERS
          ? messages.segments["special-order"]
          : findById(catalog.customers, customerId).shortName;
      return itemOf(itemOf(customer, findById(catalog.products, productId).name), format.weekdayAndDate(deliveryDate));
    }
  }
}

export function describeValue({ messages, format }: Localization, kind: DataKind, value: number): string {
  switch (kind) {
    case "orders":
    case "plan":
    case "sales":
      return format.units(value);
    case "stock":
      return messages.kilograms(format.scaleKilograms(value));
    case "pack-prices":
    case "sale-prices":
      return format.price(value);
  }
}

export function describeValueWithUnit(localization: Localization, kind: DataKind, value: number): string {
  const text = describeValue(localization, kind, value);
  return kind === "orders" || kind === "plan" || kind === "sales" ? localization.messages.unitCount(value, text) : text;
}

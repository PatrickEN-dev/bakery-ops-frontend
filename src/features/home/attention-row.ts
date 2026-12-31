import type { findAttention } from "@/domain/attention";
import { findById, type Catalog } from "@/domain/catalog";
import type { IsoDate } from "@/domain/calendar";
import type { PastNight } from "@/domain/past-night";
import type { ProductQuantity } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import type { Localization } from "@/i18n/localization";
import { nameOfReceiver } from "@/i18n/name-of-receiver";

export type AttentionItem = ReturnType<typeof findAttention>[number];

export type AttentionRow = {
  fact: string;
  reason: string;
  page:
    | "/orders"
    | `/orders/leftovers?day=${IsoDate}`
    | "/production"
    | "/production/oven"
    | "/production/next-nights"
    | "/production/past-nights"
    | "/inventory"
    | "/products"
    | "/results?topic=margin&days=7";
  item?: string;
  isUrgent?: boolean;
};

export function wordsOfCatalog(localization: Localization, { customers, products }: Catalog) {
  const { messages, format } = localization;
  const nameOfCustomer = (id: string, night?: PastNight) =>
    nameOfReceiver(localization, id, customers, night?.specialOrders ?? []);
  const shortNameOf = (id: string, night?: PastNight) =>
    customers.find((customer) => customer.id === id)?.shortName ?? nameOfCustomer(id, night);
  const sentenceOf = (names: string[]) => messages.home.names(format.list(names));
  return {
    nameOfCustomer,
    sentenceOf,
    shortNamesOf: (ids: readonly string[], night?: PastNight) => sentenceOf(ids.map((id) => shortNameOf(id, night))),
    nameOfProduct: (id: string) => findById(products, id).name,
    describe: (quantities: readonly ProductQuantity[]) => describeQuantities(localization, quantities, products),
  };
}

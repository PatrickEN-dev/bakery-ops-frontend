import type { IsoDate } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { DeliveryAttention } from "@/domain/delivery-attention";
import { describeAboveRecipe } from "@/i18n/describe-recipe-difference";
import type { Localization } from "@/i18n/localization";
import { wordsOfCatalog, type AttentionRow } from "./attention-row";

const NAMES_SHOWN = 3;

export function describeDelivered(
  localization: Localization,
  attention: DeliveryAttention,
  catalog: Catalog,
): AttentionRow {
  const { messages, format } = localization;
  const home = messages.home;
  const text = messages.nightWatch.leftovers;
  const { nameOfCustomer, shortNamesOf, nameOfProduct, sentenceOf, describe } = wordsOfCatalog(localization, catalog);

  const onDayOf = (deliveryDate: IsoDate) => messages.onDay(format.weekdayInSentence(deliveryDate));
  const leftoversPage = (deliveryDate: IsoDate) => `/orders/leftovers?day=${deliveryDate}` as const;
  const leftoversOf = (
    fact: string,
    { customers, deliveryDate }: { customers: readonly { customerId: string }[]; deliveryDate: IsoDate },
  ): AttentionRow => ({
    fact,
    reason: shortNamesOf(customers.map(({ customerId }) => customerId)),
    page: leftoversPage(deliveryDate),
  });

  switch (attention.kind) {
    case "short-delivery": {
      const { deliveries, night } = attention;
      const [first, ...others] = deliveries;
      const nightLink = night && ({ page: "/production/past-nights", item: night.run.productionDate } as const);
      if (!first || others.length > 0) {
        const customerIds = deliveries.map(({ customerId }) => customerId);
        return {
          fact: home.manyGotLess(deliveries.length),
          reason: shortNamesOf(customerIds, night),
          ...(nightLink ?? { page: "/orders" }),
        };
      }
      const names = first.missing.map(({ productId }) => nameOfProduct(productId));
      return {
        fact: home.gotLess(nameOfCustomer(first.customerId, night), describe(first.missing)),
        reason: home.missingProducts(names.length, format.list(names)),
        ...(nightLink ?? { page: "/orders", item: first.customerId }),
      };
    }
    case "above-recipe": {
      const { difference, night } = attention;
      const { fact, worth } = describeAboveRecipe(localization, difference, catalog.ingredients);
      return night
        ? { fact, reason: worth, page: "/production/past-nights", item: night.run.productionDate }
        : { fact, reason: worth, page: "/production" };
    }
    case "returned-with-defect": {
      const { customers, deliveryDate } = attention;
      const onDay = onDayOf(deliveryDate);
      const [first, ...others] = customers;
      if (!first || others.length > 0) return leftoversOf(text.severalDefects(customers.length, onDay), attention);
      return {
        fact: text.defect(nameOfCustomer(first.customerId), describe(first.items), onDay),
        reason: sentenceOf(first.items.map(({ productId }) => nameOfProduct(productId))),
        page: leftoversPage(deliveryDate),
        item: first.customerId,
      };
    }
    case "high-leftovers": {
      const { customers, deliveryDate } = attention;
      const onDay = onDayOf(deliveryDate);
      const [first, ...others] = customers;
      if (!first || others.length > 0) return leftoversOf(text.severalHigh(customers.length, onDay), attention);
      return {
        fact: text.high(nameOfCustomer(first.customerId), describe(first.left), onDay),
        reason: text.usual(format.units(first.usualUnits)),
        page: leftoversPage(deliveryDate),
        item: first.customerId,
      };
    }
    case "no-answer": {
      const { deliveryDate, customers, isNobody } = attention;
      const onDay = onDayOf(deliveryDate);
      if (isNobody) return { fact: text.nobody(onDay), reason: text.whyAnswer, page: leftoversPage(deliveryDate) };
      const [first, ...others] = customers;
      if (!first || others.length > 0) {
        const row = leftoversOf(text.severalNoAnswer(customers.length, onDay), attention);
        return customers.length > NAMES_SHOWN ? { ...row, reason: text.whyAnswer } : row;
      }
      return {
        fact: text.noAnswer(nameOfCustomer(first.customerId), onDay),
        reason: text.whyAnswer,
        page: leftoversPage(deliveryDate),
        item: first.customerId,
      };
    }
  }
}

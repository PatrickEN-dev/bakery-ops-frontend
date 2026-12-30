import type { Difference } from "@/components/difference-question";
import { findById, type Catalog, type Ingredient } from "@/domain/catalog";
import { unitCostChanges } from "@/domain/costing";
import { newPackPrices, restOf, type ArrivalDoubt } from "@/domain/receiving";
import type { OpenPurchase, PricedItem, Receipt } from "@/domain/stock";
import type { Localization } from "@/i18n/localization";

export function describePriceEffect(
  { messages, format }: Localization,
  purchase: OpenPurchase,
  arrived: readonly PricedItem[],
  { products, ingredients }: Pick<Catalog, "products" | "ingredients">,
): string | null {
  const text = messages.inventory;
  const prices = newPackPrices(purchase, arrived);
  const ingredientsAfter = ingredients.map((ingredient) => ({
    ...ingredient,
    packPriceCents: prices[ingredient.id] ?? ingredient.packPriceCents,
  }));
  const changes = unitCostChanges(products, ingredients, ingredientsAfter);
  const [change, ...others] = changes;
  if (!change) return null;
  if (others.length > 0) return text.changesCostOfMany(changes.length);
  const { product, costBeforeCents, costAfterCents } = change;
  const [before, after] = [format.price(costBeforeCents), format.price(costAfterCents)];
  return before === after ? text.changesCostOf(product.name) : text.costGoes(product.name, before, after);
}

export function describeArrivalDoubt(
  { messages, format }: Localization,
  { ingredientId, about, ordered, arrived }: ArrivalDoubt,
  ingredients: readonly Ingredient[],
): Difference {
  const { name, packKind } = findById(ingredients, ingredientId);
  if (about === "price") {
    return {
      name: messages.inventory.priceOf(name.toLowerCase()),
      now: format.price(arrived),
      expected: format.price(ordered),
    };
  }
  const inPacks = (packs: number) => messages.packs(packKind, packs, format.units(packs));
  return { name, now: inPacks(arrived), expected: inPacks(ordered) };
}

export function describeReceipt(
  { messages, format }: Localization,
  { purchase, arrived }: Receipt,
  ingredients: readonly Ingredient[],
): string {
  const text = messages.inventory;
  const received = arrived.map(({ ingredientId, packs }) => {
    const { name, packKind } = findById(ingredients, ingredientId);
    const ordered = purchase.items.find((item) => item.ingredientId === ingredientId)?.packs ?? packs;
    const inPacks = (count: number) => messages.packs(packKind, count, format.units(count));
    const amount = packs < ordered ? text.partOf(format.units(packs), inPacks(ordered)) : inPacks(packs);
    return messages.packsOf(amount, name.toLowerCase());
  });
  const list = format.list(received);
  return restOf(purchase, arrived) ? text.receivedPart(list) : text.received(list);
}

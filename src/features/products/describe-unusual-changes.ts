import type { Difference } from "@/components/difference-question";
import type { Product } from "@/domain/catalog";
import { isDoubtfulChange } from "@/domain/unusual-change";
import type { Localization } from "@/i18n/localization";

export function describeUnusualChanges(
  { messages, format }: Localization,
  before: Product,
  after: Product,
): Difference[] {
  const text = messages.returns.recipe;
  const inUnits = (units: number) => messages.unitCount(units, format.units(units));
  const compared = [
    { name: text.salePrice, from: before.salePriceCents, to: after.salePriceCents, describe: format.price },
    { name: text.batchMakes, from: before.recipe.yieldUnits, to: after.recipe.yieldUnits, describe: inUnits },
  ];
  return compared
    .filter(({ from, to }) => isDoubtfulChange(from, to))
    .map(({ name, from, to, describe }) => ({ name, now: describe(to), expected: describe(from) }));
}

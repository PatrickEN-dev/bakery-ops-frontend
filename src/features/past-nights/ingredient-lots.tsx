import { RowList } from "@/components/row-list";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { RowIcon } from "@/components/side-panel/item-row";
import { findById, type Ingredient } from "@/domain/catalog";
import type { Lot } from "@/domain/stock";
import type { Localization } from "@/i18n/localization";
import { useLocalization } from "@/i18n/localization-provider";

export function describeIngredientLot({ messages, format }: Localization, { code, receivedOn }: Lot): string {
  const text = messages.nightHistory;
  return [
    code === null ? text.lotWithoutNumber : messages.ingredientLots.code(code),
    ...(receivedOn === null ? [] : [text.lotReceived(format.dayAndMonth(receivedOn))]),
  ].join(", ");
}

type IngredientLotsProps = { lots: Lot[]; ingredients: Ingredient[]; labelId?: string };

export function IngredientLots({ lots, ingredients, labelId }: IngredientLotsProps) {
  const localization = useLocalization();
  const { language, messages } = localization;
  return (
    <RowList aria-label={labelId ? undefined : messages.nightHistory.ingredientLots} aria-labelledby={labelId}>
      {lots.map((lot) => (
        <li key={lot.id}>
          <GuardedLink
            href={`/${language}/inventory?item=lot-${lot.id}`}
            className="group/row flex min-h-13 items-center justify-between gap-4 rounded-[inherit] px-3.5 py-2 -outline-offset-2"
          >
            <span className="min-w-0">
              {findById(ingredients, lot.ingredientId).name}{" "}
              <span className="block text-note text-soft first-letter:uppercase">
                {describeIngredientLot(localization, lot)}
              </span>
            </span>
            <RowIcon />
          </GuardedLink>
        </li>
      ))}
    </RowList>
  );
}

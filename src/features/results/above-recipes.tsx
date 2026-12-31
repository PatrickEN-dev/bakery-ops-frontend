import { RowList } from "@/components/row-list";
import { ItemRow } from "@/components/side-panel/item-row";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { findById, type Ingredient } from "@/domain/catalog";
import type { AboveRecipes } from "@/domain/night-results";
import { describeIngredientUse } from "@/i18n/describe-recipe-difference";
import { useLocalization } from "@/i18n/localization-provider";

export const ABOVE_RECIPES = "above-recipes";

type AboveRecipesRowProps = { above: AboveRecipes; counting: string | null };

export function AboveRecipesRow({ above: { costCents, nights }, counting }: AboveRecipesRowProps) {
  const { messages, format } = useLocalization();
  const text = messages.closedNights;
  if (nights.length === 0) return null;
  return (
    <RowList className="mt-5">
      <li>
        <ItemRow
          item={ABOVE_RECIPES}
          action="see"
          className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 py-1.5"
        >
          <span>
            {text.aboveRecipes} {counting && <span className="block text-note text-soft">{counting} </span>}
          </span>
          <b>{text.valueOnNights(format.wholePrice(costCents), nights.length)}</b>
        </ItemRow>
      </li>
    </RowList>
  );
}

export function AboveRecipesPanel({ above, ingredients }: { above: AboveRecipes; ingredients: Ingredient[] }) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.closedNights;
  const nights = above.nights.map(({ productionDate, difference, yieldRate }) => ({
    id: productionDate,
    name: messages.ingredientLots.night(format.weekdayInSentence(productionDate), format.dayAndMonth(productionDate)),
    detail: text.useAndYield(
      describeIngredientUse(localization, difference.costliest, ingredients),
      format.percent(yieldRate),
    ),
    costCents: difference.costCents,
  }));
  const uses = above.ingredients.map(({ ingredientId, grams, costCents }) => ({
    id: ingredientId,
    name: findById(ingredients, ingredientId).name,
    detail: messages.kilograms(format.roundedKilograms(grams)),
    costCents,
  }));
  return (
    <SidePanel isModal title={text.aboveRecipes} description={text.aboveRecipesNote}>
      <PanelBody isReadOnly>
        <p className="text-total">{format.price(above.costCents)}</p>
        <Costs heading={text.byNight} items={nights} />
        <Costs heading={text.byIngredient} items={uses} />
      </PanelBody>
    </SidePanel>
  );
}

type CostsProps = { heading: string; items: { id: string; name: string; detail: string; costCents: number }[] };

function Costs({ heading, items }: CostsProps) {
  const { format } = useLocalization();
  return (
    <>
      <h3 className="mt-6 text-section font-semibold">{heading}</h3>
      <ul className="item-cards mt-2 *:px-3.5">
        {items.map(({ id, name, detail, costCents }) => (
          <li key={id} className="flex min-h-15 items-center justify-between gap-4 py-1.5">
            <span>
              {name}
              <span className="block text-note text-soft">{detail}</span>
            </span>
            <span className="font-medium whitespace-nowrap">{format.price(costCents)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

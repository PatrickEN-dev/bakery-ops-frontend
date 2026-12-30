import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { ShowAllButton } from "@/components/show-all-button";
import { ItemRow } from "@/components/side-panel/item-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { firstToRunOut, stockCoverage, type IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

const FIRST_INGREDIENTS = 6;

export function StockList({ needs }: { needs: IngredientNeed[] }) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const inKilograms = (grams: number) => messages.kilograms(format.recipeKilograms(grams));
  const panel = usePanel();
  const [showsAll, setShowsAll] = useState(false);
  const shownNeeds = firstToRunOut(needs).slice(0, showsAll ? needs.length : FIRST_INGREDIENTS);
  return (
    <section aria-labelledby="runs-out-first">
      <h3 id="runs-out-first" className="mb-2 px-1 text-section font-semibold sheet:mb-3 sheet:px-0">
        {text.runsOutFirst}
      </h3>
      <ul className="divide-y divide-line-soft overflow-hidden rounded-panel bg-white">
        {shownNeeds.map((need) => {
          const { ingredient, packsToBuy, balanceGrams, orderedGrams } = need;
          const coverage = stockCoverage(need);
          return (
            <li key={ingredient.id}>
              <ItemRow item={ingredient.id} action="change" className="flex min-h-15 items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{ingredient.name}</span>
                  <span className="block text-note text-soft">
                    {orderedGrams > 0
                      ? text.kilogramsOnTheWay(inKilograms(balanceGrams), inKilograms(orderedGrams))
                      : text.kilogramsInStock(inKilograms(balanceGrams))}
                  </span>
                </span>
                {packsToBuy > 0 && (
                  <span className="rounded-field bg-alert-pale px-2 py-1 text-note font-semibold text-alert">
                    {text.isShortOf(
                      packsToBuy,
                      messages.packs(ingredient.packKind, packsToBuy, format.units(packsToBuy)),
                    )}
                  </span>
                )}
                {coverage && (
                  <span className="whitespace-nowrap">
                    <span className="sr-only">{text.lasts} </span>
                    <span className="text-result font-semibold">{format.units(coverage.lastingDays)}</span>{" "}
                    <span className="text-soft">{messages.days(coverage.lastingDays)}</span>
                  </span>
                )}
              </ItemRow>
            </li>
          );
        })}
      </ul>
      <div className="mt-1 flex flex-wrap justify-between gap-x-6 px-1 sheet:px-5">
        <ShowAllButton
          isOpen={showsAll}
          label={showsAll ? text.showFewer : text.showOthers(needs.length - FIRST_INGREDIENTS)}
          onToggle={() => setShowsAll(!showsAll)}
        />
        <Button variant="quiet" {...panel.triggerFor(panelItems.movements)}>
          {text.movementsTitle}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </section>
  );
}

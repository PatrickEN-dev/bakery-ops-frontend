import { ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { cn } from "@/components/cn";
import { NEW_ITEM } from "@/components/new-item-button";
import { RowList } from "@/components/row-list";
import { ShowAllButton } from "@/components/show-all-button";
import { ItemRow } from "@/components/side-panel/item-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { firstToRunOut, isOnlyForSpecialOrders, shelfDays, type IngredientNeed } from "@/domain/purchasing";
import { describeUnusedLot } from "@/i18n/describe-unused-lot";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

const FIRST_INGREDIENTS = 6;

type StockListProps = { needs: IngredientNeed[]; createdId?: string };

export function StockList({ needs, createdId }: StockListProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const inKilograms = (grams: number) => messages.kilograms(format.recipeKilograms(grams));
  const panel = usePanel();
  const [showsAll, setShowsAll] = useState(false);
  const createdFirst = firstToRunOut(needs).toSorted(
    (a, b) => Number(b.ingredient.id === createdId) - Number(a.ingredient.id === createdId),
  );
  const shownNeeds = createdFirst.slice(0, showsAll ? needs.length : FIRST_INGREDIENTS);
  return (
    <section aria-labelledby="runs-out-first">
      <h3 id="runs-out-first" className="mb-2 px-1 text-section font-semibold sheet:mb-3 sheet:px-0">
        {text.runsOutFirst}
      </h3>
      <RowList>
        {shownNeeds.map((need) => {
          const { ingredient, packsToBuy, balanceGrams, orderedGrams, unused } = need;
          const days = shelfDays(need);
          const isShort = packsToBuy > 0;
          return (
            <li key={ingredient.id}>
              <ItemRow
                item={ingredient.id}
                action="change"
                className="flex min-h-15 flex-wrap items-center gap-x-3 gap-y-1 py-2"
              >
                <span className={cn("min-w-0 flex-1", isShort && "max-sheet:basis-full")}>
                  <span className="font-medium">{ingredient.name}</span>
                  <span className="block text-note text-soft">
                    {orderedGrams > 0
                      ? text.kilogramsOnTheWay(inKilograms(balanceGrams), inKilograms(orderedGrams))
                      : text.kilogramsInStock(inKilograms(balanceGrams))}
                  </span>
                  {unused.map((one) => (
                    <span key={one.lot.id} className="block text-note font-medium text-alert">
                      {describeUnusedLot(localization, one)}
                    </span>
                  ))}
                </span>
                {isShort && (
                  <span className="rounded-field bg-alert-pale px-2 py-1 text-note font-semibold text-alert max-sheet:mr-auto">
                    {text.buyPacks(messages.packs(ingredient.packKind, packsToBuy, format.units(packsToBuy)))}
                  </span>
                )}
                {days === null ? (
                  <span className="text-note text-soft">
                    {isOnlyForSpecialOrders(need) ? text.onlySpecialOrders : text.notUsed}
                  </span>
                ) : (
                  <span className="whitespace-nowrap">
                    <span className="sr-only">{text.lasts} </span>
                    <span className="text-result font-semibold">{format.units(days)}</span>{" "}
                    <span className="text-soft">{messages.days(days)}</span>
                  </span>
                )}
              </ItemRow>
            </li>
          );
        })}
      </RowList>
      <div className="mt-1 flex flex-wrap justify-between gap-x-6 px-1 sheet:px-5">
        <ShowAllButton
          isOpen={showsAll}
          label={showsAll ? text.showFewer : text.showOthers(needs.length - FIRST_INGREDIENTS)}
          onToggle={() => setShowsAll(!showsAll)}
        />
        <Button variant="quiet" {...panel.triggerFor(NEW_ITEM)}>
          <Plus aria-hidden="true" className="size-4.5" />
          {messages.products.newIngredient}
        </Button>
        <Button variant="quiet" {...panel.triggerFor(panelItems.movements)}>
          {text.movementsTitle}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </section>
  );
}

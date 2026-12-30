import { cn } from "cn";
import Link from "next/link";
import { buttonStyles } from "@/components/button";
import { Panel } from "@/components/panel";
import { purchaseCostCents, type IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

export function IngredientSection({ needs }: { needs: IngredientNeed[] }) {
  const { language, messages, format } = useLocalization();
  const text = messages.nextBake;
  const short = needs.filter(({ packsToBuy }) => packsToBuy > 0);
  const covered = needs.filter(({ packsToBuy }) => packsToBuy === 0);
  const suppliers = new Set(short.map(({ ingredient }) => ingredient.supplierId));
  return (
    <Panel aria-labelledby="ingredients">
      <div className="flex flex-col gap-3 p-4 pb-3 sheet:flex-row sheet:items-center sheet:justify-between sheet:gap-6">
        <div>
          <h2 id="ingredients" className="text-section font-semibold">
            {text.ingredientsTitle}
          </h2>
          <p className="max-w-170 text-soft">
            {text.ingredientsRule} {short.length === 0 && text.enough}
          </p>
        </div>
        {short.length > 0 && (
          <div className="flex flex-col gap-2.5 sheet:items-end wide:flex-row wide:items-center wide:gap-4 wide:whitespace-nowrap">
            <p>{text.purchaseCost(format.price(purchaseCostCents(short)), suppliers.size)}</p>
            <Link href={`/${language}/inventory`} className={buttonStyles.primary}>
              {text.reviewPurchase}
            </Link>
          </div>
        )}
      </div>
      <table aria-labelledby="ingredients" className="data-table sheet:table-fixed">
        <thead>
          <tr>
            <th scope="col" className="sheet:w-1/5">
              {text.ingredient}
            </th>
            <th scope="col" className="max-sheet:hidden">
              {text.thisBake}
            </th>
            <th scope="col" className="max-sheet:hidden">
              {text.stillToBake}
            </th>
            <th scope="col" className="max-sheet:hidden">
              {text.available}
            </th>
            <th scope="col">{text.left}</th>
            <th scope="col" className="max-sheet:hidden">
              {text.minimum}
            </th>
            <th scope="col" className="align-start sheet:w-44 sheet:pl-6 wide:w-52 wide:pl-10">
              {text.toBuy}
            </th>
          </tr>
        </thead>
        <tbody>
          {[...short, ...covered].map((need) => {
            const { ingredient, packsToBuy } = need;
            const isShort = packsToBuy > 0;
            return (
              <tr key={ingredient.id} className={cn(isShort && "is-short")}>
                <th scope="row">{ingredient.name}</th>
                <td className="max-sheet:hidden">{format.kilograms(need.runGrams)}</td>
                <td className="max-sheet:hidden">{format.kilograms(need.pendingGrams)}</td>
                <td className="max-sheet:hidden">{format.kilograms(need.availableGrams)}</td>
                <td className={cn(isShort && "font-semibold text-alert")}>
                  {format.kilograms(need.projectedGrams)}
                </td>
                <td className="text-soft max-sheet:hidden">{format.kilograms(need.minimumGrams)}</td>
                <td className="align-start sheet:pl-6 wide:pl-10">
                  {isShort &&
                    messages.packSize(
                      messages.packs(ingredient.packKind, packsToBuy, format.units(packsToBuy)),
                      format.recipeKilograms(ingredient.packGrams),
                    )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}

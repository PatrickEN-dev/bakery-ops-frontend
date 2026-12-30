import { cn } from "cn";
import Link from "next/link";
import { purchaseCostCents, type IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

const wideOnly = "hidden sheet:table-cell";

export function IngredientSection({ needs }: { needs: IngredientNeed[] }) {
  const { language, messages, format } = useLocalization();
  const text = messages.nextBake;
  const short = needs.filter(({ packsToBuy }) => packsToBuy > 0);
  const covered = needs.filter(({ packsToBuy }) => packsToBuy === 0);
  const suppliers = new Set(short.map(({ ingredient }) => ingredient.supplierId));
  return (
    <section
      aria-labelledby="ingredients"
      className="grid gap-6 py-8 sheet:col-span-2 sheet:py-12 wide:grid-cols-[var(--spacing-plane)_1fr] wide:gap-0"
    >
      <div className="grid content-start justify-items-start gap-1 px-4 sheet:px-8">
        <h2 id="ingredients" className="mb-1 text-section font-bold">
          {text.ingredientsTitle}
        </h2>
        <p className="max-w-110 text-ink-soft">{text.ingredientsRule}</p>
        {short.length === 0 ? (
          <p>{text.enough}</p>
        ) : (
          <>
            <p>{text.purchaseCost(format.price(purchaseCostCents(short)), suppliers.size)}</p>
            <Link
              href={`/${language}/inventory`}
              className="mt-4 inline-flex h-12 items-center rounded-control bg-ink px-4 font-semibold text-white hover:bg-ink-on-yolk sheet:h-10"
            >
              {text.reviewPurchase}
            </Link>
          </>
        )}
      </div>
      <table className="mx-4 max-w-205 sheet:mx-8 wide:mr-8 wide:ml-6">
        <thead>
          <tr className="h-7 text-right align-top text-note font-stretch-88% *:font-semibold">
            <th scope="col" className="text-left">
              {text.ingredient}
            </th>
            <th scope="col" className={wideOnly}>
              {text.thisBake}
            </th>
            <th scope="col" className={wideOnly}>
              {text.nextDays}
            </th>
            <th scope="col" className={wideOnly}>
              {text.available}
            </th>
            <th scope="col">{text.left}</th>
            <th scope="col" className={wideOnly}>
              {text.minimum}
            </th>
            <th scope="col" className="pl-6 text-left sheet:pl-10">
              {text.toBuy}
            </th>
          </tr>
        </thead>
        <tbody>
          {[...short, ...covered].map(({ ingredient, packsToBuy, ...need }) => (
            <tr
              key={ingredient.id}
              className={cn("h-12 text-right sheet:h-9", packsToBuy > 0 ? "font-semibold" : "text-ink-soft")}
            >
              <th scope="row" className={cn("text-left", packsToBuy === 0 && "font-normal")}>
                {ingredient.name}
              </th>
              <td className={`${wideOnly} font-normal`}>{format.kilograms(need.runGrams)}</td>
              <td className={`${wideOnly} font-normal`}>{format.kilograms(need.pendingGrams)}</td>
              <td className={`${wideOnly} font-normal`}>
                {format.kilograms(need.balanceGrams + need.orderedGrams)}
              </td>
              <td className={cn(packsToBuy > 0 && "text-alert")}>{format.kilograms(need.projectedGrams)}</td>
              <td className={`${wideOnly} font-normal`}>{format.kilograms(need.minimumGrams)}</td>
              <td className="pl-6 text-left whitespace-nowrap sheet:pl-10">
                {packsToBuy > 0 &&
                  messages.packSize(
                    messages.packs(ingredient.packKind, packsToBuy, format.units(packsToBuy)),
                    format.recipeKilograms(ingredient.packGrams),
                  )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

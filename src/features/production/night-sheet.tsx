import { findById, type Catalog } from "@/domain/catalog";
import { doughSheet, inOrderOf } from "@/domain/dough";
import type { PlannedDough } from "@/domain/dough-plan";
import type { Plant } from "@/domain/plant";
import { pickingList, unitsOf, type ProductionRun } from "@/domain/production-run";
import { describeNightPeriod } from "@/i18n/describe-night-period";
import { useLocalization } from "@/i18n/localization-provider";

type NightSheetProps = { run: ProductionRun; catalog: Catalog; plant: Plant; doughs: PlannedDough[] };

const cell = "px-1 py-1 text-left align-top font-normal";
const line = "flex break-inside-avoid justify-between gap-4 border-b border-line-soft py-1";

export function NightSheet({ run, catalog, plant, doughs: planned }: NightSheetProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const { dough, nightRecords } = messages.shopFloor;
  const { recipe: recipeText } = messages.storeroom;
  const text = nightRecords.sheet;
  const orderText = messages.doughRoom.sheet;
  const { products, ingredients } = catalog;
  const kilograms = (grams: number) => messages.kilograms(format.scaleKilograms(grams));
  const toMake = inOrderOf(planned, products)
    .map((product) => ({ product, units: unitsOf(run.orders, product.id) }))
    .filter(({ units }) => units > 0)
    .map(({ product, units }) => ({ product, units, ...doughSheet(product, units, plant) }));
  const toPick = (run.stage === "open" ? pickingList(run.orders, catalog) : run.picked).filter(
    ({ grams }) => grams > 0,
  );
  return (
    <div className="hidden print:block">
      <p className="font-semibold">{messages.bakeryName}</p>
      <p>{describeNightPeriod(localization, run)}</p>
      {planned.length > 0 && (
        <>
          <h3 className="mt-3 font-semibold">{orderText.order}</h3>
          <ol className="mt-1 columns-2 gap-8">
            {planned.map((one) => (
              <li key={`${one.productId}-${one.number}`} className={line}>
                <span>
                  <b>{format.time(one.startsAt)}</b>{" "}
                  {orderText.dough(findById(products, one.productId).name, one.number, one.count)}
                </span>
                <span className="text-right">
                  {orderText.racks(one.cartNumbers.length, format.list(one.cartNumbers.map(format.units)))}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      <table className="item-table mt-5 w-full">
        <thead>
          <tr>
            <th scope="col" className={cell}>
              {messages.production.whatToMake}
            </th>
            <th scope="col" className={`${cell} text-right`}>
              {messages.results.units}
            </th>
            <th scope="col" className={`${cell} pl-4`}>
              {text.doughs}
            </th>
          </tr>
        </thead>
        <tbody>
          {toMake.map(({ product, units, doughs, waterGrams, items, pieceGrams }) => {
            const { mixingMinutes = 0 } = product.recipe;
            return (
              <tr key={product.id} className="break-inside-avoid">
                <th scope="row" className={`${cell} font-semibold`}>
                  {product.name}
                </th>
                <td className={`${cell} text-right font-semibold`}>{format.units(units)}</td>
                <td className={`${cell} pl-4`}>
                  <b>{dough.count(doughs)}.</b>{" "}
                  {text.inEach(
                    doughs,
                    format.list(
                      [
                        { name: dough.water, grams: waterGrams },
                        ...items.map(({ ingredientId, grams }) => ({
                          name: findById(ingredients, ingredientId).name,
                          grams,
                        })),
                      ]
                        .filter(({ grams }) => grams > 0)
                        .map(({ name, grams }) => text.ofItem(name, kilograms(grams))),
                    ),
                  )}{" "}
                  {mixingMinutes > 0 && recipeText.mixFor(mixingMinutes, format.units(mixingMinutes))}{" "}
                  {recipeText.piece(format.units(pieceGrams.from), format.units(pieceGrams.to))}.
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h3 className="mt-5 font-semibold">{messages.production.tasks.open}</h3>
      <ul className="mt-1 columns-2 gap-8">
        {toPick.map(({ ingredientId, grams }) => (
          <li key={ingredientId} className={line}>
            {findById(ingredients, ingredientId).name}
            <span className="font-semibold whitespace-nowrap">{kilograms(grams)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

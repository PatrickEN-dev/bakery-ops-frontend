import { bakeryApi } from "@/api/client";
import { cn } from "@/components/cn";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { SavedChange } from "@/components/saved-change-notice";
import { addDays } from "@/domain/calendar";
import { usesIngredient } from "@/domain/catalog";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { targetKey, type DataChange } from "@/domain/data-change";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { gramsOf } from "@/domain/production-run";
import { needWithBalance, type Forecast, type IngredientNeed } from "@/domain/purchasing";
import { doubtAboutCount, MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { CountQuestion } from "./count-question";
import { describeCount } from "./describe-count";
import { LatestMovements } from "./latest-movements";

type IngredientEditorProps = {
  savedNeed: IngredientNeed;
  forecast: Forecast;
  onSaved: (change: SavedChange) => void;
};

export function IngredientEditor({ savedNeed, forecast, onSaved }: IngredientEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { changes, change, valueSeen } = usePanel();
  const { catalog, run, stock } = forecast;
  const { ingredient } = savedNeed;
  const { id, name, packKind, packGrams, packPriceCents } = ingredient;
  const balanceGrams = gramsOf(stock.balances, id);
  const countTarget = { kind: "stock", ingredientId: id } as const;
  const priceTarget = { kind: "pack-prices", ingredientId: id } as const;
  const countKey = targetKey(countTarget);
  const priceKey = targetKey(priceTarget);
  const countedGrams = changes[countKey] ?? balanceGrams;
  const priceCents = changes[priceKey] ?? packPriceCents;
  const doubt = doubtAboutCount(ingredient, balanceGrams, countedGrams);

  const packPriceLabel = text.packPrice(packKind, messages.kilograms(format.recipeKilograms(packGrams)));
  const products = catalog.products.filter((product) => usesIngredient(product, id));
  const [product, ...otherProducts] = products;
  const priceEffect =
    product && (otherProducts.length > 0 ? text.changesCostOfMany(products.length) : text.changesCostOf(product.name));

  const need = needWithBalance(savedNeed, countedGrams);
  const isShort = need.packsToBuy > 0;
  const kilograms = (grams: number) => messages.kilograms(format.kilograms(grams));
  const lines = [
    { label: text.onTheWay, grams: need.orderedGrams },
    {
      label: text.period(format.dayAndMonth(addDays(run.productionDate, PLANNED_DELIVERY_DAYS))),
      grams: need.pendingGrams - need.bookedGrams,
    },
    { label: text.specialOrders, grams: need.bookedGrams },
    { label: text.reserve, grams: need.minimumGrams },
  ].filter(({ grams }) => grams > 0);

  async function save(gramsInStock: number) {
    const edited = [
      { target: countTarget, savedValue: balanceGrams, value: gramsInStock },
      { target: priceTarget, savedValue: packPriceCents, value: priceCents },
    ]
      .filter(({ target }) => targetKey(target) in changes)
      .map(({ target, savedValue, value }): DataChange => ({
        target,
        from: valueSeen(targetKey(target), savedValue),
        to: value,
      }));
    await bakeryApi.applyChanges({ productionDate: run.productionDate, changes: edited });
    onSaved({ text: text.saved(name), changes: edited });
  }

  return (
    <EditorPanel
      title={name}
      saveLabel={text.save}
      savedValues={{ [countKey]: balanceGrams, [priceKey]: packPriceCents }}
      question={
        doubt
          ? (answers) => (
              <CountQuestion
                ingredient={ingredient}
                gramsBefore={balanceGrams}
                countedGrams={countedGrams}
                {...doubt}
                onSave={(grams) => answers.save(() => save(grams))}
                onGoBack={answers.goBack}
              />
            )
          : undefined
      }
      onSave={() => save(countedGrams)}
    >
      <NumberRow
        kind="grams"
        name={text.inStock}
        note={describeCount(localization, ingredient, countedGrams === balanceGrams ? null : countedGrams)}
        label={text.countLabel(name)}
        value={countedGrams}
        savedValue={balanceGrams}
        savedText={format.scaleKilograms(balanceGrams)}
        maximum={MAX_STOCK_GRAMS}
        onChange={(typed, isRefused) => change(countKey, typed, balanceGrams, isRefused)}
      />
      <dl className="divide-y divide-line-soft border-y border-line-soft">
        {lines.map(({ label, grams }) => (
          <div key={label} className="flex min-h-12 items-center justify-between gap-4">
            <dt className="text-soft">{label}</dt>
            <dd className="font-medium whitespace-nowrap">{kilograms(grams)}</dd>
          </div>
        ))}
        <div className={cn("flex min-h-12 items-center justify-between gap-4 font-semibold", isShort && "text-alert")}>
          <dt>{isShort ? text.missing : text.spare}</dt>
          <dd className="whitespace-nowrap">{kilograms(isShort ? need.missingGrams : need.spareGrams)}</dd>
        </div>
      </dl>
      <NumberRow
        kind="cents"
        name={packPriceLabel}
        note={priceEffect}
        label={packPriceLabel}
        value={priceCents}
        savedValue={packPriceCents}
        savedText={format.priceInput(packPriceCents)}
        maximum={MAX_PRICE_CENTS}
        onChange={(typed, isRefused) => change(priceKey, typed, packPriceCents, isRefused)}
      />
      <LatestMovements movements={stock.movements} ingredientId={id} />
    </EditorPanel>
  );
}

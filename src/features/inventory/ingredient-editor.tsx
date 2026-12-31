import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { ChoiceRows } from "@/components/choice-rows";
import { cn } from "@/components/cn";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { addDays } from "@/domain/calendar";
import { usesIngredient } from "@/domain/catalog";
import { problemOfSupplier } from "@/domain/catalog-problems";
import { ingredientCostCents, MAX_PRICE_CENTS } from "@/domain/costing";
import { targetKey } from "@/domain/data-change";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { gramsOf } from "@/domain/production-run";
import { needWithBalance, type Forecast, type IngredientNeed } from "@/domain/purchasing";
import { doubtAboutCount, MAX_STOCK_GRAMS, STOCK_LOSS_REASONS } from "@/domain/stock";
import { GRAMS_PER_KILOGRAM } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { CountQuestion } from "./count-question";
import { describeCount } from "./describe-count";
import { LatestMovements } from "./latest-movements";
import { LotList, UnusedWarning } from "./lot-list";
import { supplierFields, supplierIn } from "./supplier-draft";
import { SupplierLine } from "./supplier-line";

const LOSS_REASON_FIELD = "loss-reason";

type IngredientEditorProps = {
  savedNeed: IngredientNeed;
  forecast: Forecast;
  onSaved: (change: SavedCatalogChange) => void;
};

export function IngredientEditor({ savedNeed, forecast, onSaved }: IngredientEditorProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.inventory;
  const { changes, texts, seen, change, changeText, valueSeen } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const { catalog, run, stock } = forecast;
  const { ingredient } = savedNeed;
  const { id, name, packKind, packGrams, packPriceCents } = ingredient;
  const balanceGrams = gramsOf(stock.balances, id);
  const countTarget = { kind: "stock", ingredientId: id } as const;
  const countKey = targetKey(countTarget);
  const priceKey = "pack-price";
  const countedGrams = changes[countKey] ?? balanceGrams;
  const priceCents = changes[priceKey] ?? packPriceCents;
  const doubt = doubtAboutCount(ingredient, balanceGrams, countedGrams);
  const { supplier, saved: savedSupplier } = supplierIn({ changes, texts }, ingredient, catalog.suppliers);
  const daysKey = supplierFields.days(supplier.id);
  const savedDays = savedSupplier?.leadDays ?? 0;

  const packPriceLabel = text.packPrice(packKind, messages.kilograms(format.recipeKilograms(packGrams)));
  const products = catalog.products.filter((product) => usesIngredient(product, id));
  const [product, ...otherProducts] = products;
  const priceEffect =
    product && (otherProducts.length > 0 ? text.changesCostOfMany(products.length) : text.changesCostOf(product.name));

  const lossReason = STOCK_LOSS_REASONS.find((reason) => reason === texts[LOSS_REASON_FIELD]) ?? null;
  const missingGrams = balanceGrams - countedGrams;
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
    const before = {
      ...ingredient,
      packPriceCents: valueSeen(priceKey, packPriceCents) ?? packPriceCents,
      supplierId: seen.texts[supplierFields.id] ?? ingredient.supplierId,
    };
    const after = { ...ingredient, packPriceCents: priceCents, supplierId: supplier.id };
    const supplierBefore = savedSupplier && { ...supplier, leadDays: valueSeen(daysKey, savedDays) ?? savedDays };
    const stored = await bakeryApi.changeCatalog({
      productionDate: run.productionDate,
      language,
      ingredients: priceKey in changes || supplierFields.id in texts ? [{ before, after }] : [],
      suppliers:
        !supplierBefore || daysKey in changes
          ? [{ before: supplierBefore, after: { ...supplier, name: supplier.name.trim() } }]
          : [],
      numbers:
        countKey in changes
          ? [
              {
                target: countTarget,
                from: valueSeen(countKey, balanceGrams),
                to: gramsInStock,
                reason: lossReason ?? undefined,
              },
            ]
          : [],
    });
    onSaved({ text: text.saved(name), change: stored });
  }

  return (
    <EditorPanel
      title={name}
      saveLabel={text.save}
      savedValues={{ [countKey]: balanceGrams, [priceKey]: packPriceCents, [daysKey]: savedDays }}
      savedTexts={{ [supplierFields.id]: ingredient.supplierId }}
      onSubmit={() => setShowsProblem(true)}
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
      <UnusedWarning
        unused={countedGrams === balanceGrams ? savedNeed.unused : []}
        onTakeOut={(grams) => {
          change(countKey, balanceGrams - grams, balanceGrams);
          changeText(LOSS_REASON_FIELD, "expired", "");
        }}
      />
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
      {missingGrams > 0 && (
        <div className="pb-4">
          <ChoiceRows
            isCompact
            label={messages.ingredientLots.whatHappened(
              missingGrams / GRAMS_PER_KILOGRAM,
              kilograms(missingGrams),
              format.price(ingredientCostCents(ingredient, missingGrams)),
            )}
            options={STOCK_LOSS_REASONS.map((value) => ({ value, label: messages.ingredientLots.reasons[value] }))}
            value={lossReason}
            onChange={(chosen) => changeText(LOSS_REASON_FIELD, chosen, "")}
          />
        </div>
      )}
      <LotList lots={stock.lots.filter(({ ingredientId }) => ingredientId === id)} today={run.productionDate} />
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
      <SupplierLine
        ingredient={ingredient}
        catalog={catalog}
        problem={showsProblem ? problemOfSupplier(supplier, catalog.suppliers) : null}
      />
      <LatestMovements movements={stock.movements} ingredientId={id} />
    </EditorPanel>
  );
}

import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { ChoiceRows } from "@/components/choice-rows";
import { AllergenSection } from "@/components/side-panel/allergen-section";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import type { CatalogUse } from "@/domain/catalog-change";
import { problemOfIngredient, problemOfSupplier } from "@/domain/catalog-problems";
import { ingredientCostCents, MAX_PRICE_CENTS } from "@/domain/costing";
import { targetKey, type DataChange } from "@/domain/data-change";
import { lastPlannedDate } from "@/domain/planning";
import { gramsOf } from "@/domain/production-run";
import { needWithBalance, type Forecast, type IngredientNeed } from "@/domain/purchasing";
import { doubtAboutCount, MAX_STOCK_GRAMS, STOCK_LOSS_REASONS } from "@/domain/stock";
import { GRAMS_PER_KILOGRAM } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { describeCount } from "./describe-count";
import { describePriceDoubt } from "./describe-price-doubt";
import { ingredientChangeOf } from "./ingredient-change";
import { allergensIn, ingredientFields, ingredientIn, textOfAllergens } from "./ingredient-draft";
import { IngredientQuestion } from "./ingredient-question";
import { LatestMovements } from "./latest-movements";
import { LotList, UnusedWarning } from "./lot-list";
import { NameAndPack } from "./name-and-pack";
import { NeedLines } from "./need-lines";
import { ProductsWithIngredient } from "./products-with-ingredient";
import { supplierFields, supplierIn } from "./supplier-draft";
import { SupplierLine } from "./supplier-line";

const LOSS_REASON_FIELD = "loss-reason";

type IngredientEditorProps = {
  savedNeed: IngredientNeed;
  forecast: Forecast & CatalogUse;
  onSaved: (change: SavedCatalogChange) => void;
};

export function IngredientEditor({ savedNeed, forecast, onSaved }: IngredientEditorProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.inventory;
  const { changes, texts, seen, change, changeText, valueSeen } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const { catalog, run, stock, plant } = forecast;
  const { ingredient } = savedNeed;
  const { id, name, packPriceCents, pricedOn } = ingredient;
  const edited = ingredientIn({ changes, texts }, ingredient);
  const balanceGrams = gramsOf(stock.balances, id);
  const countTarget = { kind: "stock", ingredientId: id } as const;
  const countKey = targetKey(countTarget);
  const countedGrams = changes[countKey] ?? balanceGrams;
  const doubt = doubtAboutCount(edited, balanceGrams, countedGrams);
  const asksPrice = edited.packGrams !== ingredient.packGrams && !(ingredientFields.packPrice in changes);
  const priceDoubt = asksPrice ? null : describePriceDoubt(localization, ingredient, edited);
  const supplierDraft = supplierIn({ changes, texts }, ingredient, catalog.suppliers);
  const { supplier, saved: savedSupplier } = supplierDraft;
  const savedAllergens = plant.allergens[id] ?? null;
  const allergensText = texts[ingredientFields.allergens];
  const otherNames = catalog.ingredients.filter((other) => other.id !== id).map((other) => other.name);
  const packPriceLabel = text.packPrice(edited.packKind, messages.kilograms(format.recipeKilograms(edited.packGrams)));
  const lossReason = STOCK_LOSS_REASONS.find((reason) => reason === texts[LOSS_REASON_FIELD]) ?? null;
  const missingGrams = balanceGrams - countedGrams;

  async function save(gramsInStock: number, answeredPriceCents: number | null) {
    const count: DataChange = {
      target: countTarget,
      from: valueSeen(countKey, balanceGrams),
      to: gramsInStock,
      reason: lossReason ?? undefined,
    };
    const stored = await bakeryApi.changeCatalog({
      productionDate: run.productionDate,
      language,
      ...ingredientChangeOf({
        now: { changes, texts },
        seen,
        ingredient,
        supplier: supplierDraft,
        savedAllergens,
        answeredPriceCents,
      }),
      numbers: countKey in changes ? [count] : [],
    });
    onSaved({ text: text.saved(edited.name.trim()), change: stored });
  }

  return (
    <EditorPanel
      title={name}
      saveLabel={text.save}
      savedValues={{
        [countKey]: balanceGrams,
        [ingredientFields.packPrice]: packPriceCents,
        [ingredientFields.packWeight]: ingredient.packGrams,
        [supplierFields.days(supplier.id)]: savedSupplier?.leadDays ?? 0,
      }}
      savedTexts={{
        [ingredientFields.name]: name,
        [ingredientFields.packKind]: ingredient.packKind,
        [ingredientFields.allergens]: textOfAllergens(savedAllergens),
        [supplierFields.id]: ingredient.supplierId,
        [supplierFields.name(supplier.id)]: savedSupplier?.name ?? "",
      }}
      onSubmit={() => setShowsProblem(true)}
      question={
        asksPrice || priceDoubt || doubt
          ? (answers) => (
              <IngredientQuestion
                before={ingredient}
                after={edited}
                asksPrice={asksPrice}
                priceDoubt={priceDoubt}
                gramsBefore={balanceGrams}
                countedGrams={countedGrams}
                doubt={doubt}
                onAnswer={(grams, cents) => answers.save(() => save(grams, cents))}
                onGoBack={answers.goBack}
              />
            )
          : undefined
      }
      onSave={() => save(countedGrams, null)}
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
        note={describeCount(localization, edited, countedGrams === balanceGrams ? null : countedGrams)}
        label={text.countLabel(name)}
        value={countedGrams}
        savedValue={balanceGrams}
        savedText={format.scaleKilograms(balanceGrams)}
        maximum={MAX_STOCK_GRAMS}
        onChange={(typed, isRefused) => {
          change(countKey, typed, balanceGrams, isRefused);
          if (typed === balanceGrams) changeText(LOSS_REASON_FIELD, "", "");
        }}
      />
      {missingGrams > 0 && (
        <div className="py-4">
          <ChoiceRows
            isCompact
            label={messages.ingredientLots.whatHappened(
              missingGrams / GRAMS_PER_KILOGRAM,
              messages.kilograms(format.kilograms(missingGrams)),
              format.price(ingredientCostCents(ingredient, missingGrams)),
            )}
            options={STOCK_LOSS_REASONS.map((value) => ({ value, label: messages.ingredientLots.reasons[value] }))}
            value={lossReason}
            onChange={(chosen) => changeText(LOSS_REASON_FIELD, chosen, "")}
          />
        </div>
      )}
      <LotList lots={stock.lots.filter(({ ingredientId }) => ingredientId === id)} today={run.productionDate} />
      <NeedLines
        need={needWithBalance(savedNeed, countedGrams)}
        lastPlannedDate={lastPlannedDate(run, forecast.workDays)}
      />
      <NumberRow
        kind="cents"
        name={packPriceLabel}
        note={pricedOn && messages.storeroom.prices.pricedOn(format.dayAndMonth(pricedOn))}
        label={packPriceLabel}
        value={edited.packPriceCents}
        savedValue={packPriceCents}
        savedText={format.priceInput(packPriceCents)}
        maximum={MAX_PRICE_CENTS}
        onChange={(typed, isRefused) => change(ingredientFields.packPrice, typed, packPriceCents, isRefused)}
      />
      <ProductsWithIngredient products={catalog.products} ingredientId={id} />
      <SupplierLine
        ingredient={ingredient}
        catalog={catalog}
        problem={showsProblem ? problemOfSupplier(supplier, catalog.suppliers) : null}
      />
      <div className="mt-3 grid">
        <NameAndPack
          saved={ingredient}
          edited={edited}
          problem={showsProblem ? problemOfIngredient(edited, otherNames) : null}
          use={forecast}
          onDeleted={onSaved}
        />
        <AllergenSection
          marked={allergensText === undefined ? savedAllergens : allergensIn(allergensText)}
          onChange={(marked) =>
            changeText(ingredientFields.allergens, textOfAllergens(marked), textOfAllergens(savedAllergens))
          }
        />
      </div>
      <LatestMovements movements={stock.movements} suppliers={catalog.suppliers} ingredientId={id} />
    </EditorPanel>
  );
}

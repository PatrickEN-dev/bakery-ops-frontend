import { bakeryApi } from "@/api/client";
import { cn } from "@/components/cn";
import { NumberField } from "@/components/number-field";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import type { SavedChange } from "@/components/saved-change-notice";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog, type Product } from "@/domain/catalog";
import { MAX_PRICE_CENTS, rawMaterialMargin, recipeCost } from "@/domain/costing";
import type { DataChange } from "@/domain/data-change";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";

type ProductEditorProps = {
  product: Product;
  catalog: Catalog;
  productionDate: IsoDate;
  onSaved: (change: SavedChange) => void;
};

export function ProductEditor({ product, catalog, productionDate, onSaved }: ProductEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.products;
  const { changes, change, valueSeen } = usePanel();

  const ingredients = catalog.ingredients.map((ingredient) => ({
    ...ingredient,
    packPriceCents: changes[ingredient.id] ?? ingredient.packPriceCents,
  }));
  const salePriceCents = changes[product.id] ?? product.salePriceCents;
  const cost = recipeCost(product, ingredients);
  const { marginCents } = rawMaterialMargin(salePriceCents, cost.unitCostCents);
  const changedIngredients = catalog.ingredients.filter(({ id }) => id in changes);
  const otherProducts = catalog.products.filter(
    ({ id, recipe }) =>
      id !== product.id &&
      recipe.items.some(({ ingredientId }) => changedIngredients.some((one) => one.id === ingredientId)),
  );

  const savedPrices = Object.fromEntries([
    [product.id, product.salePriceCents],
    ...catalog.ingredients.map(({ id, packPriceCents }) => [id, packPriceCents]),
  ]);

  async function save() {
    const packPriceChanges = changedIngredients.map(({ id, packPriceCents }): DataChange => ({
      target: { kind: "pack-prices", ingredientId: id },
      from: valueSeen(id, packPriceCents),
      to: changes[id] ?? packPriceCents,
    }));
    const salePriceChange: DataChange = {
      target: { kind: "sale-prices", productId: product.id },
      from: valueSeen(product.id, product.salePriceCents),
      to: salePriceCents,
    };
    const priceChanges = product.id in changes ? [salePriceChange, ...packPriceChanges] : packPriceChanges;
    await bakeryApi.applyChanges({ productionDate, changes: priceChanges });
    onSaved({ text: text.saved(product.name), changes: priceChanges });
  }

  return (
    <EditorPanel
      title={product.name}
      description={text.batchOf(format.units(product.recipe.yieldUnits), product.bakedGrams)}
      saveLabel={text.save}
      note={otherProducts.length > 0 ? text.alsoChanges(format.list(otherProducts.map(({ name }) => name))) : undefined}
      savedValues={savedPrices}
      onSave={save}
    >
      <PriceRow
        name={text.salePrice}
        note={text.perUnit}
        label={text.salePriceLabel(product.name)}
        cents={salePriceCents}
        savedCents={product.salePriceCents}
        onChange={(cents, isRefused) => change(product.id, cents, product.salePriceCents, isRefused)}
      />
      <p role="status" className="border-y border-line-soft py-3">
        <span className={cn("text-result font-semibold", marginCents <= 0 && "text-alert")}>
          {marginCents <= 0 ? text.loses(format.price(-marginCents)) : text.leaves(format.price(marginCents))}
        </span>
        <span className="block text-soft">{text.unitCost(format.price(cost.unitCostCents))}</span>
      </p>
      <h3 className="mt-6 font-semibold">{text.ingredients}</h3>
      <p className="text-soft">{text.batchCost(format.price(cost.batchCostCents))}</p>
      <ul className="mt-1 divide-y divide-line-soft">
        {cost.lines.map(({ ingredient, grams, costCents }) => {
          const pack = describePacks(localization, ingredient, 1);
          const savedCents = findById(catalog.ingredients, ingredient.id).packPriceCents;
          return (
            <li key={ingredient.id}>
              <PriceRow
                name={ingredient.name}
                note={text.amountAndCost(format.recipeKilograms(grams), format.price(costCents))}
                hint={pack}
                label={text.packPriceLabel(ingredient.name, pack)}
                cents={ingredient.packPriceCents}
                savedCents={savedCents}
                onChange={(cents, isRefused) => change(ingredient.id, cents, savedCents, isRefused)}
              />
            </li>
          );
        })}
        <li className="flex min-h-13 items-center justify-between gap-4 text-soft">
          {text.water}
          <span>{messages.kilograms(format.recipeKilograms(product.recipe.waterGrams))}</span>
        </li>
      </ul>
    </EditorPanel>
  );
}

type PriceRowProps = {
  name: string;
  note: string;
  hint?: string;
  label: string;
  cents: number;
  savedCents: number;
  onChange: (cents: number, isRefused?: boolean) => void;
};

function PriceRow({ name, note, hint, label, cents, savedCents, onChange }: PriceRowProps) {
  const { messages, format } = useLocalization();
  const isEdited = cents !== savedCents;
  return (
    <div className="makes-room-for-problem flex items-start justify-between gap-4 py-3">
      <p className="pt-0.5">
        <span className="font-medium">{name}</span>
        <span className="block text-note text-soft">{note}</span>
      </p>
      <div className="w-32 shrink-0">
        <NumberField
          kind="cents"
          label={label}
          value={cents}
          maximum={MAX_PRICE_CENTS}
          isEdited={isEdited}
          onChange={onChange}
        />
        <p className="mt-1 text-right text-note text-soft empty:hidden">
          {hint}
          {isEdited && <span className="block">{messages.previously(format.priceInput(savedCents))}</span>}
        </p>
      </div>
    </div>
  );
}

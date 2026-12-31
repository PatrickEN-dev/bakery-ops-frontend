import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { ChoiceField } from "@/components/choice-field";
import { ChoiceRows } from "@/components/choice-rows";
import { DifferenceQuestion } from "@/components/difference-question";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { arrivalDate, type IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import { MAX_UNITS } from "@/domain/production-run";
import { arrivedCostCents, doubtsAboutArrival } from "@/domain/receiving";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";
import { describeArrivalDoubt } from "./describe-arrival";
import { panelItems } from "./panel-items";

const FIELDS = {
  ingredient: "ingredient",
  place: "place",
  packs: (ingredientId: string) => `packs/${ingredientId}`,
  price: (ingredientId: string) => `price/${ingredientId}`,
} as const;
const HERE = "here";
const ON_THE_WAY = "on-the-way";

type OtherPurchaseEditorProps = {
  catalog: Pick<Catalog, "ingredients" | "suppliers">;
  productionDate: IsoDate;
  onPlaced: (purchaseId: string) => void;
};

export function OtherPurchaseEditor({ catalog, productionDate, onPlaced }: OtherPurchaseEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.storeroom.otherPurchase;
  const { changes, texts, change, changeText } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const ingredient = catalog.ingredients.find(({ id }) => id === texts[FIELDS.ingredient]) ?? null;
  const byName = catalog.ingredients.toSorted((a, b) => a.name.localeCompare(b.name));
  const isHere = texts[FIELDS.place] === HERE;
  const usual = ingredient && { ingredientId: ingredient.id, packs: 1, packPriceCents: ingredient.packPriceCents };
  const bought = usual && {
    ...usual,
    packs: changes[FIELDS.packs(usual.ingredientId)] ?? usual.packs,
    packPriceCents: changes[FIELDS.price(usual.ingredientId)] ?? usual.packPriceCents,
  };
  const doubts = usual && bought ? doubtsAboutArrival({ items: [{ ...usual, packs: bought.packs }] }, [bought]) : [];
  const supplier = ingredient && findById(catalog.suppliers, ingredient.supplierId);

  async function save() {
    if (!bought || !supplier) return;
    const purchaseId = await bakeryApi.placePurchase({
      supplierId: supplier.id,
      items: bought.packs > 0 ? [bought] : [],
      isHere,
    });
    onPlaced(purchaseId);
    if (isHere) return { opens: panelItems.arrival({ id: purchaseId }) };
  }

  return (
    <EditorPanel
      title={text.open}
      description={supplier && messages.storeroom.movements.purchaseFrom(supplier.name)}
      saveLabel={text.save}
      warning={bought?.packs === 0 ? messages.errors["nothing-bought"] : undefined}
      savesUnchanged
      onSubmit={() => setShowsProblem(true)}
      question={
        ingredient && doubts.length > 0
          ? (answers) => (
              <DifferenceQuestion
                description={ingredient.name}
                differences={doubts.map((doubt) => describeArrivalDoubt(localization, doubt, catalog.ingredients))}
                confirmLabel={text.save}
                onConfirm={() => answers.save(save)}
                onGoBack={answers.goBack}
              />
            )
          : undefined
      }
      onSave={save}
    >
      <div className="grid gap-4">
        <ChoiceField
          label={text.ingredient}
          options={[
            ...(ingredient ? [] : [{ value: "", label: text.choose }]),
            ...byName.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          value={ingredient?.id ?? ""}
          problem={showsProblem && !ingredient ? text.problem : undefined}
          onChange={(id) => changeText(FIELDS.ingredient, id, "")}
        />
        {ingredient && supplier && usual && bought && (
          <>
            <ul className="grid gap-1.5">
              <QuantityRow
                name={text.packs}
                note={describePacks(localization, ingredient, 1)}
                label={messages.inventory.packsLabel(ingredient.name)}
                value={bought.packs}
                step={1}
                maximum={MAX_UNITS}
                isEdited={bought.packs !== usual.packs}
                onChange={(typed, isRefused) => change(FIELDS.packs(ingredient.id), typed, usual.packs, isRefused)}
              />
              <li>
                <NumberRow
                  kind="cents"
                  name={messages.products.packPrice}
                  label={messages.products.packPrice}
                  value={bought.packPriceCents}
                  savedValue={usual.packPriceCents}
                  savedText={format.priceInput(usual.packPriceCents)}
                  maximum={MAX_PRICE_CENTS}
                  onChange={(typed, isRefused) =>
                    change(FIELDS.price(ingredient.id), typed, usual.packPriceCents, isRefused)
                  }
                />
              </li>
            </ul>
            <ChoiceRows
              label={text.whereIsIt}
              options={[
                {
                  value: ON_THE_WAY,
                  label: messages.inventory.arrives(
                    messages.onDay(format.fullDate(arrivalDate(productionDate, supplier.leadDays))),
                  ),
                },
                { value: HERE, label: text.isHere },
              ]}
              value={isHere ? HERE : ON_THE_WAY}
              onChange={(place) => changeText(FIELDS.place, place, ON_THE_WAY)}
            />
            <p role="status" className="text-result font-semibold">
              {format.price(arrivedCostCents([bought]))}
            </p>
          </>
        )}
      </div>
    </EditorPanel>
  );
}

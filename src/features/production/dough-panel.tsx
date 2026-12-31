import { BreadLabel } from "@/components/bread-label";
import type { Notice } from "@/components/notice";
import { NumberRow } from "@/components/side-panel/number-row";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { UndoNotice } from "@/components/undo-notice";
import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog, type Product } from "@/domain/catalog";
import { doughSheet, waterCelsius } from "@/domain/dough";
import type { PlannedDough } from "@/domain/dough-plan";
import { isAccepted, type DoughRecord } from "@/domain/night-floor";
import { bakingOf, type Plant } from "@/domain/plant";
import type { IngredientQuantity } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { describePieceWeight } from "./describe-dough";
import { DoughList } from "./dough-list";
import { keepWarmth, useWarmthOfNight } from "./kept-warmth";

const MAX_ROOM_CELSIUS = 60;

type DoughPanelProps = {
  product: Product;
  units: number;
  ingredients: Catalog["ingredients"];
  plant: Plant;
  productionDate: IsoDate;
  planned: PlannedDough[];
  records: DoughRecord[];
  isBeingMade: boolean;
  notice: Notice | null;
  onUndone: () => void;
};

export function DoughPanel({
  product,
  units,
  ingredients,
  plant,
  productionDate,
  planned,
  records,
  isBeingMade,
  notice,
  onUndone,
}: DoughPanelProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.dough;
  const { recipe: recipeText } = messages.storeroom;
  const { mixingMinutes = 0 } = product.recipe;
  const sheet = doughSheet(product, units, plant);
  const { doughs, unitsPerDough, waterGrams, items, toppings, pieceGrams } = sheet;
  const unitsText = describeQuantities(localization, [{ productId: product.id, units: unitsPerDough }], [product]);
  const water = { id: "water", name: text.water, grams: waterGrams };
  const named = (quantities: readonly IngredientQuantity[]) =>
    quantities.map(({ ingredientId, grams }) => ({
      id: ingredientId,
      name: findById(ingredients, ingredientId).name,
      grams,
    }));
  return (
    <SidePanel title={text.open(product.name)}>
      <PanelBody isReadOnly>
        <div className="has-[p]:mb-3">
          <UndoNotice text={notice?.text ?? null} onUndo={async () => notice?.undo()} onUndone={onUndone} />
        </div>
        <p className="text-title text-balance">{text.doughs(doughs, unitsText)}</p>
        {mixingMinutes > 0 && (
          <p className="mt-1 text-section">{recipeText.mixFor(mixingMinutes, format.units(mixingMinutes))}</p>
        )}
        {planned.length > 0 && (
          <DoughList
            doughs={planned}
            records={records}
            product={product}
            pieceWeight={describePieceWeight(localization, sheet)}
            canWrite={isBeingMade}
          />
        )}
        <h3 className="mt-4 text-soft">{text.inEach(doughs)}</h3>
        <WeighedList items={[...(waterGrams > 0 ? [water] : []), ...named(items)]} />
        <p className="pt-3 text-soft">{recipeText.piece(format.units(pieceGrams.from), format.units(pieceGrams.to))}</p>
        {toppings.length > 0 && (
          <>
            <h3 className="mt-4 text-soft">{text.toppings(doughs)}</h3>
            <WeighedList items={named(toppings)} />
          </>
        )}
        {bakingOf(plant, product)?.restsInTheCold && <WaterTemperature plant={plant} productionDate={productionDate} />}
        {isBeingMade && (
          <div className="mt-5 border-t border-line">
            <BreadLabel
              product={product}
              productionDate={productionDate}
              ingredients={ingredients}
              plant={plant}
              canPrint
            />
          </div>
        )}
      </PanelBody>
    </SidePanel>
  );
}

function WeighedList({ items }: { items: { id: string; name: string; grams: number }[] }) {
  const { messages, format } = useLocalization();
  return (
    <ul className="item-cards mt-2 *:px-3.5">
      {items.map(({ id, name, grams }) => (
        <li key={id} className="flex min-h-13 items-center justify-between gap-4">
          <span className="font-medium">{name}</span>
          <span className="text-total whitespace-nowrap">{messages.kilograms(format.scaleKilograms(grams))}</span>
        </li>
      ))}
    </ul>
  );
}

function WaterTemperature({ plant, productionDate }: { plant: Plant; productionDate: IsoDate }) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.dough;
  const { flour, room } = useWarmthOfNight(productionDate);
  const { celsius, needsIce, doughCelsius } = waterCelsius(flour, room, plant);
  const doughText = format.celsius(doughCelsius);
  return (
    <div className="mt-5 border-t border-line pt-4">
      <p role="status">
        <span className="block text-title">{text.waterAt(format.celsius(celsius))}</span>
        {isAccepted({ step: "dough", celsius: doughCelsius }) ? (
          <>
            {needsIce && <span className="block font-medium">{text.withIce}</span>}
            <span className="block text-soft">{text.whyWater(doughText)}</span>
          </>
        ) : (
          <span className="block font-medium">{text.tooHot(doughText)}</span>
        )}
      </p>
      <div className="mt-3 grid gap-1.5">
        <NumberRow
          kind="celsius"
          name={text.flour}
          label={text.flour}
          value={flour}
          maximum={MAX_ROOM_CELSIUS}
          onChange={(typed) => keepWarmth(productionDate, { flour: typed })}
        />
        <NumberRow
          kind="celsius"
          name={text.room}
          label={text.room}
          value={room}
          maximum={MAX_ROOM_CELSIUS}
          onChange={(typed) => keepWarmth(productionDate, { room: typed })}
        />
      </div>
    </div>
  );
}

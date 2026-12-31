import { useState } from "react";
import { NumberRow } from "@/components/side-panel/number-row";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { findById, type Catalog, type Product } from "@/domain/catalog";
import { doughSheet, waterCelsius } from "@/domain/dough";
import { isAccepted } from "@/domain/night-floor";
import { bakingOf, type Plant } from "@/domain/plant";
import type { IngredientQuantity } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";

const USUAL_CELSIUS = { flour: 24, room: 26 };
const MAX_ROOM_CELSIUS = 60;

type DoughPanelProps = { product: Product; units: number; ingredients: Catalog["ingredients"]; plant: Plant };

export function DoughPanel({ product, units, ingredients, plant }: DoughPanelProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.dough;
  const { recipe: recipeText } = messages.storeroom;
  const { mixingMinutes = 0 } = product.recipe;
  const { doughs, unitsPerDough, waterGrams, items, toppings, pieceGrams } = doughSheet(product, units, plant);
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
        <p className="text-title text-balance">{text.doughs(doughs, unitsText)}</p>
        {mixingMinutes > 0 && (
          <p className="mt-1 text-section">{recipeText.mixFor(mixingMinutes, format.units(mixingMinutes))}</p>
        )}
        <h3 className="mt-4 text-soft">{text.inEach}</h3>
        <WeighedList items={[...(waterGrams > 0 ? [water] : []), ...named(items)]} />
        <p className="pt-3 text-soft">{recipeText.piece(format.units(pieceGrams.from), format.units(pieceGrams.to))}</p>
        {toppings.length > 0 && (
          <>
            <h3 className="mt-4 text-soft">{text.toppings}</h3>
            <WeighedList items={named(toppings)} />
          </>
        )}
        {bakingOf(plant, product)?.restsInTheCold && <WaterTemperature plant={plant} />}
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

function WaterTemperature({ plant }: { plant: Plant }) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.dough;
  const [flour, setFlour] = useState(USUAL_CELSIUS.flour);
  const [room, setRoom] = useState(USUAL_CELSIUS.room);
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
          kind="units"
          name={text.flour}
          label={text.flour}
          value={flour}
          maximum={MAX_ROOM_CELSIUS}
          onChange={setFlour}
        />
        <NumberRow
          kind="units"
          name={text.room}
          label={text.room}
          value={room}
          maximum={MAX_ROOM_CELSIUS}
          onChange={setRoom}
        />
      </div>
    </div>
  );
}

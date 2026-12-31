import { useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, nightFloorQuery, plantQuery, productionRunQuery } from "@/api/queries";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { isRegular } from "@/domain/catalog";
import { nightStart } from "@/domain/night-start";
import { missingCarts, ovenProgram } from "@/domain/oven-program";
import { isPlantLocked, MAX_COLD_REST_HOURS, MINUTES_PER_HOUR, SMALLEST_MIXER_GRAMS } from "@/domain/plant";
import { catalogOfNight } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { PlantBreads } from "./plant-breads";
import { keepPlantChange } from "./plant-change";
import { PlantDetail } from "./plant-detail";
import { bakedProducts, plantFields, withEntries, type PlantNumber } from "./plant-draft";
import { PlantRoutes } from "./plant-routes";
import { PlantSection } from "./plant-section";
import { PlantTime } from "./plant-time";

const MAX_OVENS = 20;
const MAX_CARTS = 999;
const MAX_MINUTES = 12 * MINUTES_PER_HOUR;
const MAX_MIXER_GRAMS = 1_000_000;

export function PlantEditor({ customerToPlace }: { customerToPlace: string | null }) {
  const { language, messages, format } = useLocalization();
  const { oven, plant: text, ovenNight } = messages.shopFloor;
  const { changes, texts, change } = usePanel();
  const [{ data: catalog }, { data: run }, { data: plant }, { data: floor }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, plantQuery, nightFloorQuery],
  });
  const [plantAsOpened, setPlantAsOpened] = useState(plant);

  const { products } = catalog;
  const customers = catalog.customers.filter(isRegular);
  const draft = withEntries(plant, products, { changes, texts });
  const breads = bakedProducts(draft, products);
  const closesTooEarly = draft.ovenUntil <= draft.ovenFrom;
  const canBake =
    !closesTooEarly && draft.ovens > 0 && breads.every(({ baking }) => baking.unitsPerCart > 0 && baking.minutes > 0);
  const nightProducts = catalogOfNight(run, catalog).products;
  const program = canBake ? ovenProgram(run, nightProducts, draft, floor) : null;
  const start = program && draft.mixerGrams > 0 ? nightStart(program, nightProducts, draft) : null;
  const usedCarts = program?.carts.length ?? 0;

  if (isPlantLocked(run, floor)) {
    return (
      <PlantDetail plant={plant} products={products} customers={customers} opensRoutes={customerToPlace !== null} />
    );
  }

  async function save() {
    try {
      await bakeryApi.savePlant({ before: plantAsOpened, after: draft });
    } catch (error) {
      setPlantAsOpened(plant);
      throw error;
    }
    keepPlantChange({ before: plantAsOpened, after: draft });
  }

  const describeCarts = () => {
    if (!program || usedCarts === 0) return undefined;
    const missing = missingCarts(program, draft);
    return missing > 0 ? text.notEnoughCarts(missing) : text.usesCarts(usedCarts);
  };
  const numberOf = (key: PlantNumber, maximum: number) => ({
    kind: "units" as const,
    value: draft[key],
    maximum,
    savedValue: plant[key],
    savedText: format.units(plant[key]),
    onChange: (typed: number, isRefused?: boolean) => change(key, typed, plant[key], isRefused),
  });
  const minutesRow = (key: PlantNumber, label: string, note?: string) => (
    <NumberRow name={label} label={label} note={note} {...numberOf(key, MAX_MINUTES)} />
  );

  return (
    <EditorPanel
      title={text.title}
      saveLabel={text.save}
      warning={program?.missingMinutes ? oven.doesNotFit(format.duration(program.missingMinutes)) : undefined}
      note={program && usedCarts > 0 ? oven.startsAt(format.time(program.startsAt)) : undefined}
      onSave={save}
    >
      <PlantSection title={text.sections.oven} startsOpen={customerToPlace === null}>
        <NumberRow
          name={text.ovens}
          label={text.ovens}
          {...numberOf("ovens", MAX_OVENS)}
          problem={draft.ovens === 0 ? text.atLeastOne : undefined}
        />
        <div className="grid grid-cols-2 items-start gap-3 py-3">
          <PlantTime field={plantFields.ovenFrom} label={text.from} saved={plant.ovenFrom} />
          <PlantTime
            field={plantFields.ovenUntil}
            label={text.until}
            saved={plant.ovenUntil}
            problem={closesTooEarly ? text.untilBeforeFrom : undefined}
          />
        </div>
        {minutesRow("changeMinutes", text.changeMinutes)}
        <NumberRow
          name={text.carts}
          label={text.carts}
          note={describeCarts()}
          {...numberOf("carts", MAX_CARTS)}
          problem={draft.carts === 0 ? text.atLeastOne : undefined}
        />
      </PlantSection>
      <PlantSection title={text.sections.times}>
        <NumberRow
          name={text.mixer}
          label={text.mixer}
          {...numberOf("mixerGrams", MAX_MIXER_GRAMS)}
          kind="recipeGrams"
          savedText={format.recipeKilograms(plant.mixerGrams)}
          problem={draft.mixerGrams < SMALLEST_MIXER_GRAMS ? text.atLeastOne : undefined}
        />
        {minutesRow("mixingMinutes", ovenNight.plant.mixing)}
        <NumberRow
          name={ovenNight.plant.coldRest}
          label={ovenNight.plant.coldRest}
          note={start ? ovenNight.plant.firstDough(format.time(start.firstDoughAt)) : undefined}
          {...numberOf("coldRestHours", MAX_COLD_REST_HOURS)}
        />
        {minutesRow("warmUpMinutes", text.warmUp)}
        {minutesRow(
          "heatingMinutes",
          ovenNight.plant.heating,
          start ? ovenNight.plant.ovenOn(format.time(start.ovenOnAt)) : undefined,
        )}
        {minutesRow("packingMinutes", text.packing)}
        {minutesRow("loadingMinutes", text.loading)}
      </PlantSection>
      <PlantSection title={text.sections.breads}>
        <PlantBreads saved={bakedProducts(plant, products)} draft={breads} />
      </PlantSection>
      <PlantSection title={text.sections.routes} startsOpen={customerToPlace !== null}>
        <PlantRoutes saved={plant} draft={draft} customers={customers} customerToPlace={customerToPlace} />
      </PlantSection>
    </EditorPanel>
  );
}

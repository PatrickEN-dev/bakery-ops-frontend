import { useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, nightFloorQuery, plantQuery, productionRunQuery } from "@/api/queries";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { isRegular } from "@/domain/catalog";
import { doughPlan } from "@/domain/dough-plan";
import { nightCapacity, type Resource } from "@/domain/night-capacity";
import { nightStart } from "@/domain/night-start";
import { ovenProgram } from "@/domain/oven-program";
import { isPlantLocked, SMALLEST_MIXER_GRAMS } from "@/domain/plant";
import { catalogOfNight } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { PlantBreads } from "./plant-breads";
import { keepPlantChange } from "./plant-change";
import { PlantDetail } from "./plant-detail";
import { bakedProducts, plantFields, withEntries, type NumbersSection } from "./plant-draft";
import { PlantNumbers } from "./plant-numbers";
import { PlantRoutes } from "./plant-routes";
import { PlantSection } from "./plant-section";
import { PlantTime } from "./plant-time";

export function PlantEditor({ customerToPlace }: { customerToPlace: string | null }) {
  const { language, messages, format } = useLocalization();
  const { oven, plant: text } = messages.shopFloor;
  const { plantCare } = messages;
  const { changes, texts } = usePanel();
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
  const canMix = program !== null && draft.mixerGrams >= SMALLEST_MIXER_GRAMS;
  const start = canMix ? nightStart(program, nightProducts, draft) : null;
  const uses = canMix ? nightCapacity(program.carts, doughPlan(program.carts, nightProducts, draft), draft) : [];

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

  function describeRacks(resource: Resource): string | undefined {
    const use = uses.find((one) => one.resource === resource);
    if (!use) return undefined;
    const missing = use.needed - use.available;
    return missing > 0 ? text.notEnoughCarts(missing) : text.usesCarts(use.needed);
  }

  function describeFirstDough(): string {
    const { note, firstDough, beforeTheTeam } = plantCare.doughTeam;
    if (!start) return note;
    const describe = start.firstDoughAt < draft.doughFrom ? beforeTheTeam : firstDough;
    return `${note} ${describe(format.time(start.firstDoughAt))}`;
  }

  const tonight = {
    carts: describeRacks("carts"),
    coldRoomCarts: describeRacks("cold-room"),
    coolingRacks: describeRacks("racks"),
    heatingMinutes: start ? plantCare.turnOnAt(format.time(start.ovenOnAt)) : undefined,
  };
  const numbersOf = (section: NumbersSection) => (
    <PlantNumbers section={section} saved={plant} draft={draft} tonight={tonight} />
  );

  return (
    <EditorPanel
      title={text.title}
      saveLabel={text.save}
      warning={program?.missingMinutes ? oven.doesNotFit(format.duration(program.missingMinutes)) : undefined}
      note={program && program.carts.length > 0 ? oven.startsAt(format.time(program.startsAt)) : undefined}
      onSave={save}
    >
      <PlantSection title={text.sections.oven} startsOpen={customerToPlace === null}>
        <div className="grid grid-cols-2 items-start gap-3">
          <PlantTime field={plantFields.ovenFrom} label={text.from} saved={plant.ovenFrom} />
          <PlantTime
            field={plantFields.ovenUntil}
            label={text.until}
            saved={plant.ovenUntil}
            problem={closesTooEarly ? text.untilBeforeFrom : undefined}
          />
        </div>
        <p className="pb-2 text-note text-soft">{plantCare.ovenHours}</p>
        {numbersOf("oven")}
      </PlantSection>
      <PlantSection title={text.sections.dough}>
        <div className="pb-2">
          <PlantTime
            field={plantFields.doughFrom}
            label={plantCare.doughTeam.label}
            saved={plant.doughFrom}
            hint={describeFirstDough()}
          />
        </div>
        {numbersOf("dough")}
      </PlantSection>
      <PlantSection title={text.sections.racks}>{numbersOf("racks")}</PlantSection>
      <PlantSection title={text.sections.packing}>{numbersOf("packing")}</PlantSection>
      <PlantSection title={text.sections.breads}>
        <PlantBreads saved={bakedProducts(plant, products)} draft={breads} catalog={catalog} />
      </PlantSection>
      <PlantSection title={text.sections.routes} startsOpen={customerToPlace !== null}>
        <PlantRoutes saved={plant} draft={draft} customers={customers} customerToPlace={customerToPlace} />
      </PlantSection>
    </EditorPanel>
  );
}

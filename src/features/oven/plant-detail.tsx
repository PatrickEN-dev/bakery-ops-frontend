import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import type { Customer, Product } from "@/domain/catalog";
import { PICKUP, routeOf, type Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { bakedProducts } from "./plant-draft";
import { PlantSection } from "./plant-section";

type PlantDetailProps = { plant: Plant; products: Product[]; customers: Customer[] };

export function PlantDetail({ plant, products, customers }: PlantDetailProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.plant;
  const describeRoute = (customerId: string) => {
    const { id, leavesAt } = routeOf(plant, customerId);
    return id === PICKUP
      ? text.pickup
      : text.routeChoice(plant.routes.findIndex((route) => route.id === id) + 1, format.time(leavesAt));
  };
  return (
    <SidePanel title={text.title} description={text.locked}>
      <PanelBody isReadOnly>
        <PlantSection title={text.sections.oven} startsOpen>
          <Facts
            facts={[
              [text.ovens, format.units(plant.ovens)],
              [text.from, format.time(plant.ovenFrom)],
              [text.until, format.time(plant.ovenUntil)],
              [text.changeMinutes, format.units(plant.changeMinutes)],
              [text.carts, format.units(plant.carts)],
            ]}
          />
        </PlantSection>
        <PlantSection title={text.sections.times}>
          <Facts
            facts={[
              [text.warmUp, format.units(plant.warmUpMinutes)],
              [text.cooling, format.units(plant.coolingMinutes)],
              [text.packing, format.units(plant.packingMinutes)],
              [text.loading, format.units(plant.loadingMinutes)],
              [text.mixer, format.recipeKilograms(plant.mixerGrams)],
            ]}
          />
        </PlantSection>
        <PlantSection title={text.sections.breads}>
          <Facts
            facts={bakedProducts(plant, products).map(({ product, baking }) => [
              product.name,
              text.program(format.units(baking.unitsPerCart), baking.minutes),
            ])}
          />
        </PlantSection>
        <PlantSection title={text.sections.routes}>
          <Facts facts={customers.map(({ id, name }) => [name, describeRoute(id)])} />
        </PlantSection>
      </PanelBody>
    </SidePanel>
  );
}

function Facts({ facts }: { facts: [name: string, value: string][] }) {
  return (
    <dl className="divide-y divide-line-soft">
      {facts.map(([name, value]) => (
        <div key={name} className="flex min-h-11 items-center justify-between gap-4 py-2">
          <dt>{name}</dt>
          <dd className="shrink-0 text-right font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

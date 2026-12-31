import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import type { Customer, Product } from "@/domain/catalog";
import { PICKUP, routeOf, type Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { describeBaking } from "./describe-baking";
import { bakedProducts } from "./plant-draft";
import { PlantSection } from "./plant-section";

type PlantDetailProps = { plant: Plant; products: Product[]; customers: Customer[]; opensRoutes: boolean };

export function PlantDetail({ plant, products, customers, opensRoutes }: PlantDetailProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const { plant: text, ovenNight } = messages.shopFloor;
  const describeRoute = (customerId: string) => {
    const { id, leavesAt } = routeOf(plant, customerId);
    return id === PICKUP
      ? text.pickup
      : text.routeChoice(plant.routes.findIndex((route) => route.id === id) + 1, format.time(leavesAt));
  };
  return (
    <SidePanel title={text.title} description={text.locked}>
      <PanelBody isReadOnly>
        <PlantSection title={text.sections.oven} startsOpen={!opensRoutes}>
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
              [text.mixer, format.recipeKilograms(plant.mixerGrams)],
              [ovenNight.plant.mixing, format.units(plant.mixingMinutes)],
              [ovenNight.plant.coldRest, format.units(plant.coldRestHours)],
              [text.warmUp, format.units(plant.warmUpMinutes)],
              [ovenNight.plant.heating, format.units(plant.heatingMinutes)],
              [text.packing, format.units(plant.packingMinutes)],
              [text.loading, format.units(plant.loadingMinutes)],
            ]}
          />
        </PlantSection>
        <PlantSection title={text.sections.breads}>
          <ul className="item-cards *:px-3.5">
            {bakedProducts(plant, products).map(({ product, baking }) => (
              <li key={product.id} className="py-2">
                <p className="font-medium">{product.name}</p>
                <p className="text-note text-soft">{describeBaking(localization, baking)}</p>
              </li>
            ))}
          </ul>
        </PlantSection>
        <PlantSection title={text.sections.routes} startsOpen={opensRoutes}>
          <Facts facts={customers.map(({ id, name }) => [name, describeRoute(id)])} />
        </PlantSection>
      </PanelBody>
    </SidePanel>
  );
}

function Facts({ facts }: { facts: [name: string, value: string][] }) {
  return (
    <dl className="item-cards *:px-3.5">
      {facts.map(([name, value]) => (
        <div key={name} className="flex min-h-11 items-center justify-between gap-4 py-2">
          <dt>{name}</dt>
          <dd className="shrink-0 text-right font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

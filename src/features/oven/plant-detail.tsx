import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import type { Customer, Product } from "@/domain/catalog";
import { PICKUP, routeOf, type Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { describeBaking } from "./describe-baking";
import { Facts } from "./facts";
import { bakedProducts, NUMBERS_OF_SECTION, type NumbersSection } from "./plant-draft";
import { PlantSection } from "./plant-section";

type PlantDetailProps = { plant: Plant; products: Product[]; customers: Customer[]; opensRoutes: boolean };

export function PlantDetail({ plant, products, customers, opensRoutes }: PlantDetailProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const { plant: text } = messages.shopFloor;
  const { numbers, doughTeam } = messages.plantCare;
  const factsOf = (section: NumbersSection) =>
    NUMBERS_OF_SECTION[section].map((number): [name: string, value: string] => [
      numbers[number].name,
      number === "mixerGrams" ? format.recipeKilograms(plant[number]) : format.units(plant[number]),
    ]);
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
              [text.from, format.time(plant.ovenFrom)],
              [text.until, format.time(plant.ovenUntil)],
              ...factsOf("oven"),
            ]}
          />
        </PlantSection>
        <PlantSection title={text.sections.dough}>
          <Facts facts={[[doughTeam.label, format.time(plant.doughFrom)], ...factsOf("dough")]} />
        </PlantSection>
        <PlantSection title={text.sections.racks}>
          <Facts facts={factsOf("racks")} />
        </PlantSection>
        <PlantSection title={text.sections.packing}>
          <Facts facts={factsOf("packing")} />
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

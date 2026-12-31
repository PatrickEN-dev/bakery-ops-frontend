import type { PastNight } from "@/domain/past-night";
import { routesOfTheNight } from "@/domain/plant";
import { describeRoute } from "@/i18n/describe-route";
import { useLocalization } from "@/i18n/localization-provider";
import { FactList } from "./fact-list";
import { FoldedSection } from "./folded-section";

export function NightRecords({ night: { floor, plant } }: { night: PastNight }) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.pastNights;
  const signed = floor.signatures.map(({ step, by }) => ({ label: text.signed[step], value: by }));
  const left = routesOfTheNight(plant).flatMap((route) => {
    const departure = floor.departures.find(({ routeId }) => routeId === route.id);
    if (!departure) return [];
    const { at, driver } = departure;
    return [{ label: describeRoute(localization, route, plant.routes), value: text.left(format.timeOf(at), driver) }];
  });
  if (signed.length + left.length === 0) return null;
  return (
    <FoldedSection title={text.signaturesAndRoutes}>
      <FactList facts={[...signed, ...left]} />
    </FoldedSection>
  );
}

import { departureOf } from "@/domain/departure";
import type { PastNight } from "@/domain/past-night";
import { routesOfTheNight } from "@/domain/plant";
import { describeDeparture, describeTrip } from "@/i18n/describe-departure";
import { useLocalization } from "@/i18n/localization-provider";
import { FactList } from "./fact-list";
import { FoldedSection } from "./folded-section";

export function NightRecords({ night: { run, floor, plant } }: { night: PastNight }) {
  const localization = useLocalization();
  const { messages } = localization;
  const text = messages.pastNights;
  const signed = floor.signatures.map(({ step, by }) => ({ label: text.signed[step], value: by }));
  const { deliveryDates } = run;
  const left = deliveryDates.flatMap((deliveryDate) =>
    routesOfTheNight(plant).flatMap((route) => {
      const departure = departureOf(floor.departures, route.id, deliveryDate);
      if (!departure) return [];
      const label = describeTrip(localization, { route, routes: plant.routes, deliveryDate, deliveryDates });
      return [{ label, value: describeDeparture(localization, departure) }];
    }),
  );
  if (signed.length + left.length === 0) return null;
  return (
    <FoldedSection title={text.signaturesAndRoutes}>
      <FactList facts={[...signed, ...left]} />
    </FoldedSection>
  );
}

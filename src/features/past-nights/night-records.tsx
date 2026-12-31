import { departureOf } from "@/domain/departure";
import { minutesLateOnTheRoad, type PastNight } from "@/domain/past-night";
import { routesOfTheNight } from "@/domain/plant";
import { describeDeparture, describeTrip } from "@/i18n/describe-departure";
import { useLocalization } from "@/i18n/localization-provider";
import { FactList } from "./fact-list";
import { FoldedSection } from "./folded-section";

export function NightRecords({ night: { run, floor, plant } }: { night: PastNight }) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.pastNights;
  const history = messages.nightHistory;
  const { cleaning } = messages.shopFloor.nightRecords;
  const signed = floor.signatures.map(({ step, by }) => ({ label: text.signed[step], value: by }));
  const { deliveryDates } = run;
  const left = deliveryDates.flatMap((deliveryDate) =>
    routesOfTheNight(plant).flatMap((route) => {
      const departure = departureOf(floor.departures, route.id, deliveryDate);
      if (!departure) return [];
      const label = describeTrip(localization, { route, routes: plant.routes, deliveryDate, deliveryDates });
      const minutesLate = minutesLateOnTheRoad(departure, plant);
      const value = describeDeparture(localization, departure);
      return [{ label, value: minutesLate > 0 ? history.lateDeparture(value, format.duration(minutesLate)) : value }];
    }),
  );
  const cleaned = floor.cleaning.map(({ area, at }) => ({
    label: history.cleaning(cleaning.areas[area]),
    value: cleaning.doneAt(format.timeOf(at)),
  }));
  const facts = [...signed, ...left, ...cleaned];
  if (facts.length === 0) return null;
  return (
    <FoldedSection title={text.records}>
      <FactList facts={facts} />
    </FoldedSection>
  );
}

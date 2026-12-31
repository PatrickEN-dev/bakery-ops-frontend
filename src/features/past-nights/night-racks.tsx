import type { IsoDate } from "@/domain/calendar";
import { findById, type Product } from "@/domain/catalog";
import { isLate, punctuality, racksOfNight, restSpread, type PastNight, type RackOfNight } from "@/domain/past-night";
import { useLocalization } from "@/i18n/localization-provider";
import { describeTime } from "./describe-night";
import { FoldedSection } from "./folded-section";

type NightRacksProps = { night: PastNight; products: Product[] };

export function NightRacks({ night, products }: NightRacksProps) {
  const { messages, format } = useLocalization();
  const text = messages.pastNights;
  const racks = racksOfNight(night, products);
  const { onTime, written, total } = punctuality(racks);
  const rest = restSpread(racks);
  if (racks.length === 0) return null;
  return (
    <FoldedSection title={written > 0 ? text.racksOnTime(onTime, written, total - written) : text.racks(racks.length)}>
      {rest && (
        <p className="mb-2 px-1 text-soft">
          {messages.nightHistory.restBetween(format.duration(rest.shortest), format.duration(rest.longest))}
        </p>
      )}
      <ul className="item-cards *:px-3.5 *:py-2.5">
        {racks.map((rack) => (
          <Rack
            key={rack.lot}
            rack={rack}
            product={findById(products, rack.cart.productId)}
            productionDate={night.run.productionDate}
          />
        ))}
      </ul>
    </FoldedSection>
  );
}

type RackProps = { rack: RackOfNight; product: Product; productionDate: IsoDate };

function Rack({ rack, product, productionDate }: RackProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.pastNights;
  const history = messages.nightHistory;
  const { cart, lot, units, readings, minutesLate, restMinutes, leftBehind, isLost } = rack;
  const describeUnits = () => {
    if (isLost) return text.rackLost;
    const left = format.units(units);
    return units < cart.units ? history.unitsLeft(left, format.units(cart.units)) : left;
  };
  return (
    <li>
      <p className="flex items-baseline justify-between gap-4">
        <span className="max-w-2/3 wrap-break-word">
          <span className="font-semibold whitespace-nowrap">{lot}</span> {product.name}
        </span>
        <span className="text-right font-medium">{describeUnits()}</span>
      </p>
      <dl className="mt-1 grid grid-cols-3 gap-2 text-note empty:hidden">
        {readings.map(({ step, at, celsius }) => (
          <div key={step}>
            <dt className="text-soft">{text.readings[step]}</dt>
            <dd>{describeTime(localization, productionDate, at)}</dd>
            <dd className="text-soft">{format.celsius(celsius)}</dd>
          </div>
        ))}
      </dl>
      {restMinutes !== null && (
        <p className="mt-1 text-note text-soft">{history.rested(format.duration(restMinutes))}</p>
      )}
      {leftBehind !== null && <p className="mt-1 text-note font-medium">{history.passedAhead(leftBehind)}</p>}
      {isLate(rack) && <p className="mt-1 text-note font-medium">{text.late(format.duration(minutesLate ?? 0))}</p>}
    </li>
  );
}

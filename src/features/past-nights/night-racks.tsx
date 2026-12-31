import { findById, type Product } from "@/domain/catalog";
import { isLate, punctuality, racksOfNight, type PastNight, type RackOfNight } from "@/domain/past-night";
import { useLocalization } from "@/i18n/localization-provider";
import { FoldedSection } from "./folded-section";

type NightRacksProps = { night: PastNight; products: Product[] };

export function NightRacks({ night, products }: NightRacksProps) {
  const text = useLocalization().messages.pastNights;
  const racks = racksOfNight(night, products);
  const { onTime, written } = punctuality(racks);
  if (racks.length === 0) return null;
  return (
    <FoldedSection title={written > 0 ? text.racksOnTime(onTime, written) : text.racks(racks.length)}>
      <ul className="item-cards *:px-3.5 *:py-2.5">
        {racks.map((rack) => (
          <Rack key={rack.lot} rack={rack} product={findById(products, rack.cart.productId)} />
        ))}
      </ul>
    </FoldedSection>
  );
}

function Rack({ rack, product }: { rack: RackOfNight; product: Product }) {
  const { messages, format } = useLocalization();
  const text = messages.pastNights;
  const { cart, lot, readings, minutesLate, isLost } = rack;
  return (
    <li>
      <p className="flex items-baseline justify-between gap-4">
        <span>
          <span className="font-semibold whitespace-nowrap">{lot}</span> {product.name}
        </span>
        <span className="font-medium">{isLost ? text.rackLost : format.units(cart.units)}</span>
      </p>
      <dl className="mt-1 grid grid-cols-3 gap-2 text-note empty:hidden">
        {readings.map(({ step, at, celsius }) => (
          <div key={step}>
            <dt className="text-soft">{text.readings[step]}</dt>
            <dd>{format.timeOf(at)}</dd>
            <dd className="text-soft">{format.celsius(celsius)}</dd>
          </div>
        ))}
      </dl>
      {isLate(rack) && <p className="mt-1 text-note font-medium">{text.late(format.duration(minutesLate ?? 0))}</p>}
    </li>
  );
}

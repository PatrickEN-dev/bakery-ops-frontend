import { MILLISECONDS_PER_MINUTE } from "./calendar";
import type { Catalog } from "./catalog";
import type { CartStep } from "./night-floor";
import { racksOfNight, type PastNight, type RackOfNight } from "./past-night";
import { catalogOfNight } from "./production-run";

const LAST_NIGHTS = 7;
const LEAST_RACKS = 3;
const CLEAR_DIFFERENCE_MINUTES = 5;

export function realCoolingMinutes(
  nights: readonly PastNight[],
  catalog: Pick<Catalog, "products" | "ingredients">,
): Map<string, number> {
  const racks = nights
    .slice(-LAST_NIGHTS)
    .flatMap((night) => racksOfNight(night, catalogOfNight(night.run, catalog).products));
  const cooled = racks.flatMap((rack) => {
    const minutes = coolingOf(rack);
    return minutes === null ? [] : [{ productId: rack.cart.productId, minutes }];
  });
  return new Map(
    [...Map.groupBy(cooled, ({ productId }) => productId)]
      .filter(([, own]) => own.length >= LEAST_RACKS)
      .map(([productId, own]) => [productId, middleOf(own.map(({ minutes }) => minutes))]),
  );
}

export function isCoolingClearlyOff(setMinutes: number, realMinutes: number): boolean {
  return Math.abs(setMinutes - realMinutes) >= CLEAR_DIFFERENCE_MINUTES;
}

function coolingOf({ readings }: RackOfNight): number | null {
  const timeOf = (wanted: CartStep) => {
    const reading = readings.find(({ step }) => step === wanted);
    return reading ? Date.parse(reading.at) : null;
  };
  const baked = timeOf("baked");
  const packed = timeOf("packed");
  return baked === null || packed === null || packed < baked ? null : (packed - baked) / MILLISECONDS_PER_MINUTE;
}

function middleOf(values: readonly number[]): number {
  const inOrder = values.toSorted((a, b) => a - b);
  const half = (inOrder.length - 1) / 2;
  const [below = 0, above = below] = [inOrder[Math.floor(half)], inOrder[Math.ceil(half)]];
  return Math.round((below + above) / 2);
}

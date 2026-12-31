import { keptValue, useKeptValue } from "@/components/kept-value";
import type { IsoDate } from "@/domain/calendar";

type Warmth = { flour: number; room: number };
type WarmthOfNight = { productionDate: IsoDate; warmth: Warmth };

const USUAL_CELSIUS: Warmth = { flour: 24, room: 26 };

const keptWarmth = keptValue<WarmthOfNight | null>(null);

export function useWarmthOfNight(productionDate: IsoDate): Warmth {
  return warmthOf(useKeptValue(keptWarmth), productionDate);
}

export function keepWarmth(productionDate: IsoDate, typed: Partial<Warmth>): void {
  keptWarmth.write({ productionDate, warmth: { ...warmthOf(keptWarmth.read(), productionDate), ...typed } });
}

function warmthOf(kept: WarmthOfNight | null, productionDate: IsoDate): Warmth {
  return kept?.productionDate === productionDate ? kept.warmth : USUAL_CELSIUS;
}

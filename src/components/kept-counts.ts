import type { IsoDate } from "@/domain/calendar";
import type { ProductionRun } from "@/domain/production-run";
import { keptValue } from "./kept-value";

type CountedNumbers = Record<Exclude<ProductionRun["stage"], "open">, Record<string, number>>;
type KeptCounts = { productionDate: IsoDate; numbers: CountedNumbers };

const NOTHING_COUNTED: CountedNumbers = { picked: {}, produced: {}, dispatched: {} };

export const keptCounts = keptValue<KeptCounts | null>(null);

export function countsOfNight(kept: KeptCounts | null, productionDate: IsoDate): CountedNumbers {
  return kept?.productionDate === productionDate ? kept.numbers : NOTHING_COUNTED;
}

import { keptValue, useKeptValue } from "@/components/kept-value";
import type { Plant } from "@/domain/plant";

type PlantChange = { before: Plant; after: Plant };

const lastChange = keptValue<PlantChange | null>(null);

export const keepPlantChange = lastChange.write;

export function useLastPlantChange(): PlantChange | null {
  return useKeptValue(lastChange);
}

export function isSamePlant(one: Plant, other: Plant): boolean {
  return JSON.stringify(one) === JSON.stringify(other);
}

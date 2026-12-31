import type { IngredientNeed } from "./purchasing";

export function needToBuy(name: string, packsToBuy: number, packGrams = 25_000): IngredientNeed {
  const missingGrams = packsToBuy * packGrams;
  return {
    ingredient: {
      id: name.toLowerCase(),
      name,
      supplierId: "mill",
      packKind: "sack",
      packGrams,
      packPriceCents: 8_750,
    },
    balanceGrams: 0,
    unused: [],
    unusedGrams: 0,
    arrivals: [],
    orderedGrams: 0,
    availableGrams: 0,
    nights: [],
    pendingGrams: missingGrams,
    bookedGrams: 0,
    bookedBy: [],
    minimumGrams: 0,
    spareGrams: -missingGrams,
    missingGrams,
    packsToBuy,
  };
}

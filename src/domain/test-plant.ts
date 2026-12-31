import type { Product } from "./catalog";
import type { NightFloor } from "./night-floor";
import { ovenProgram, type OvenProgram } from "./oven-program";
import type { Baking, Plant } from "./plant";

export const NIGHT = "2026-08-12";

export const rollBaking: Baking = {
  unitsPerCart: 100,
  minutes: 20,
  celsius: 200,
  steamSeconds: 0,
  coolingMinutes: 60,
  restsInTheCold: true,
  coldRestHours: 12,
  warmUpMinutes: 90,
};

export const oneOven: Plant = {
  ovens: 1,
  changeMinutes: 10,
  ovenFrom: 1_200,
  ovenUntil: 1_680,
  carts: 40,
  mixingMinutes: 15,
  coldRoomCarts: 40,
  coolingRacks: 20,
  doughFrom: 480,
  shapedPerHour: 2_000,
  packedPerHour: 2_400,
  heatingMinutes: 40,
  packingMinutes: 30,
  loadingMinutes: 20,
  mixerGrams: 5_000,
  mixerFriction: 12,
  pickupAt: 1_860,
  routes: [{ id: "early", leavesAt: 1_710, customerIds: ["market"] }],
  baking: { roll: rollBaking },
  shelfLifeDays: {},
  allergens: {},
};

export function breadOf(id: string): Product {
  return {
    id,
    name: id,
    kind: "bread",
    bakedGrams: 40,
    salePriceCents: 50,
    orderStep: 10,
    recipe: { yieldUnits: 100, waterGrams: 0, items: [{ ingredientId: "flour", grams: 5_000 }] },
  };
}

export function programOf(units: Record<string, number>, plant: Plant): OvenProgram {
  const orders = Object.entries(units).map(([productId, ordered]) => ({
    productId,
    customerId: "market",
    units: ordered,
    originalUnits: ordered,
  }));
  return ovenProgram({ deliveryDates: ["2026-08-13"], orders }, Object.keys(units).map(breadOf), plant);
}

type Hours = Record<number, string>;

export function floorWith(bakedAt: Hours, packedAt: Hours = {}): NightFloor {
  return {
    productionDate: NIGHT,
    carts: Object.entries(bakedAt).map(([cart, at]) => {
      const packed = packedAt[Number(cart)];
      return {
        cartNumber: Number(cart),
        readings: [
          { step: "dough", celsius: 23, at },
          { step: "baked", celsius: 97, at },
          ...(packed ? [{ step: "packed" as const, celsius: 30, at: packed }] : []),
        ],
      };
    }),
    losses: [],
    stops: [],
    rooms: [],
    departures: [],
    signatures: [],
    cleaning: [],
    lateOrders: [],
    doughs: [],
  };
}

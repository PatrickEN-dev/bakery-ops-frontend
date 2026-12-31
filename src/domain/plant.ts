import { addDays, type IsoDate } from "./calendar";
import type { Product, ProductKind } from "./catalog";
import { hasWorkRecorded, type NightFloor } from "./night-floor";
import type { ProductionRun } from "./production-run";

export const MINUTES_PER_HOUR = 60;
export const SMALLEST_MIXER_GRAMS = 1_000;
export const MAX_MIXER_GRAMS = 1_000_000;
export const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

export type Baking = {
  unitsPerCart: number;
  minutes: number;
  celsius: number;
  steamSeconds: number;
  coolingMinutes: number;
  restsInTheCold: boolean;
  coldRestHours: number;
  warmUpMinutes: number;
};

export type Route = { id: string; leavesAt: number; customerIds: string[] };

export const ALLERGENS = ["wheat", "milk", "egg", "soy", "peanut", "nuts", "sesame", "fish", "crustaceans"] as const;

export type Allergen = (typeof ALLERGENS)[number];

export type Plant = {
  ovens: number;
  changeMinutes: number;
  ovenFrom: number;
  ovenUntil: number;
  carts: number;
  coldRoomCarts: number;
  coolingRacks: number;
  doughFrom: number;
  mixingMinutes: number;
  shapedPerHour: number;
  packedPerHour: number;
  heatingMinutes: number;
  packingMinutes: number;
  loadingMinutes: number;
  mixerGrams: number;
  mixerFriction: number;
  pickupAt: number;
  routes: Route[];
  baking: Record<string, Baking>;
  shelfLifeDays: Record<string, number>;
  allergens: Record<string, Allergen[]>;
};

export const PICKUP = "pickup";
export const MAX_OVEN_CELSIUS = 400;
export const MAX_COLD_REST_HOURS = 24;
export const GOOD_REST_HOURS = { from: 8, to: 16 };

const USUAL_BAKING: Record<ProductKind, Baking | null> = {
  bread: {
    unitsPerCart: 400,
    minutes: 20,
    celsius: 200,
    steamSeconds: 0,
    coolingMinutes: 60,
    restsInTheCold: true,
    coldRestHours: 8,
    warmUpMinutes: 90,
  },
  pizza: {
    unitsPerCart: 60,
    minutes: 10,
    celsius: 240,
    steamSeconds: 0,
    coolingMinutes: 20,
    restsInTheCold: false,
    coldRestHours: 8,
    warmUpMinutes: 90,
  },
  savory: null,
  sweet: null,
};
const USUAL_SHELF_LIFE_DAYS: Record<ProductKind, number> = { bread: 3, pizza: 4, savory: 3, sweet: 5 };
export const MAX_SHELF_LIFE_DAYS = 365;

export function bakingOf({ baking }: Pick<Plant, "baking">, { id, kind }: Pick<Product, "id" | "kind">): Baking | null {
  return baking[id] ?? USUAL_BAKING[kind];
}

export function shelfLifeDaysOf(
  { shelfLifeDays }: Pick<Plant, "shelfLifeDays">,
  { id, kind }: Pick<Product, "id" | "kind">,
): number {
  return shelfLifeDays[id] ?? USUAL_SHELF_LIFE_DAYS[kind];
}

export function bestBefore(
  plant: Pick<Plant, "shelfLifeDays">,
  product: Pick<Product, "id" | "kind">,
  productionDate: IsoDate,
): IsoDate {
  return addDays(productionDate, shelfLifeDaysOf(plant, product));
}

export function allergensOf(
  { allergens }: Pick<Plant, "allergens">,
  { recipe }: Pick<Product, "recipe">,
): { contains: Allergen[]; unknownIngredientIds: string[] } {
  const ids = recipe.items.map(({ ingredientId }) => ingredientId);
  return {
    contains: ALLERGENS.filter((allergen) => ids.some((id) => allergens[id]?.includes(allergen))),
    unknownIngredientIds: ids.filter((id) => !(id in allergens)),
  };
}

export function isPlantLocked({ stage }: Pick<ProductionRun, "stage">, floor: NightFloor): boolean {
  return stage === "produced" || stage === "dispatched" || hasWorkRecorded(floor);
}

export function routesOfTheNight({ routes, pickupAt }: Pick<Plant, "routes" | "pickupAt">): Route[] {
  return [...routes.toSorted((a, b) => a.leavesAt - b.leavesAt), { id: PICKUP, leavesAt: pickupAt, customerIds: [] }];
}

export function routeOf(plant: Pick<Plant, "routes" | "pickupAt">, customerId: string): Route {
  const all = routesOfTheNight(plant);
  const route = all.find(({ customerIds }) => customerIds.includes(customerId)) ?? all.at(-1);
  if (!route) throw new Error("A night always has the pickup");
  return route;
}

export function loadingOrder<Item extends { customerId: string }>(
  { customerIds }: Route,
  items: readonly Item[],
): Item[] {
  const stopOf = ({ customerId }: Item) => customerIds.indexOf(customerId);
  return items.toSorted((a, b) => stopOf(b) - stopOf(a));
}

export function clockOf(minutes: number): string {
  const ofTheDay = minutes % MINUTES_PER_DAY;
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return `${twoDigits(Math.floor(ofTheDay / MINUTES_PER_HOUR))}:${twoDigits(ofTheDay % MINUTES_PER_HOUR)}`;
}

export function minutesOfClock(clock: string): number | null {
  const [hour, minute] = clock.split(":").map(Number);
  if (hour === undefined || minute === undefined || Number.isNaN(hour + minute)) return null;
  return hour * MINUTES_PER_HOUR + minute;
}

export function nightMinutes(clock: string): number | null {
  const ofTheDay = minutesOfClock(clock);
  if (ofTheDay === null) return null;
  return ofTheDay < MINUTES_PER_DAY / 2 ? ofTheDay + MINUTES_PER_DAY : ofTheDay;
}

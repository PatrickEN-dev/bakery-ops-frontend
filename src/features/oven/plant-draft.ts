import type { PanelEntries, PanelTexts } from "@/components/side-panel/panel-draft";
import type { Product } from "@/domain/catalog";
import { bakingOf, minutesOfClock, nightMinutes, type Baking, type Plant, type Route } from "@/domain/plant";

export const NUMBERS_OF_SECTION = {
  oven: ["ovens", "changeMinutes", "heatingMinutes"],
  dough: ["mixerGrams", "mixingMinutes", "mixerFriction", "shapedPerHour"],
  racks: ["carts", "coldRoomCarts", "coolingRacks"],
  packing: ["packingMinutes", "packedPerHour", "loadingMinutes"],
} as const;

export type NumbersSection = keyof typeof NUMBERS_OF_SECTION;

export type PlantNumber = (typeof NUMBERS_OF_SECTION)[NumbersSection][number];

const COLD_NUMBERS = ["coldRestHours", "warmUpMinutes"] as const;
const OVEN_NUMBERS = ["minutes", "celsius", "steamSeconds", "coolingMinutes"] as const;
const BREAD_NUMBERS = ["unitsPerCart", ...COLD_NUMBERS, ...OVEN_NUMBERS] as const;

export type BreadNumber = (typeof BREAD_NUMBERS)[number];

export type BakedProduct = { product: Product; baking: Baking };

export const plantFields = {
  ovenFrom: "oven-from",
  ovenUntil: "oven-until",
  doughFrom: "dough-from",
  leavesAt: (routeId: string) => `leaves-at/${routeId}`,
  stops: "stops",
  ofBread: (number: BreadNumber | "restsInTheCold", productId: string) => `${number}/${productId}`,
} as const;

export function bakedProducts(plant: Plant, products: readonly Product[]): BakedProduct[] {
  return products.flatMap((product) => {
    const baking = bakingOf(plant, product);
    return baking ? [{ product, baking }] : [];
  });
}

export function numbersAfterTheCold({ restsInTheCold }: Baking): readonly BreadNumber[] {
  return restsInTheCold ? [...COLD_NUMBERS, ...OVEN_NUMBERS] : OVEN_NUMBERS;
}

export function hasChanged(saved: Baking, edited: Baking): boolean {
  return (
    saved.restsInTheCold !== edited.restsInTheCold || BREAD_NUMBERS.some((number) => saved[number] !== edited[number])
  );
}

export function withEntries(plant: Plant, products: readonly Product[], { changes, texts }: PanelEntries): Plant {
  const numbers = Object.values(NUMBERS_OF_SECTION).flat();
  const timeOf = (key: string, saved: number, read = nightMinutes) => read(texts[key] ?? "") ?? saved;
  return {
    ...plant,
    ...Object.fromEntries(numbers.map((number) => [number, changes[number] ?? plant[number]])),
    ovenFrom: timeOf(plantFields.ovenFrom, plant.ovenFrom),
    ovenUntil: timeOf(plantFields.ovenUntil, plant.ovenUntil),
    doughFrom: timeOf(plantFields.doughFrom, plant.doughFrom, minutesOfClock),
    routes: arrangedRoutes(plant, texts).map((route) => ({
      ...route,
      leavesAt: timeOf(plantFields.leavesAt(route.id), route.leavesAt),
    })),
    baking: bakedProducts(plant, products).reduce((current, { product: { id }, baking }) => {
      const typed = BREAD_NUMBERS.map(
        (number) => [number, changes[plantFields.ofBread(number, id)] ?? baking[number]] as const,
      );
      const rests = changes[plantFields.ofBread("restsInTheCold", id)] ?? Number(baking.restsInTheCold);
      const edited = { ...baking, ...Object.fromEntries(typed), restsInTheCold: rests === 1 };
      return hasChanged(baking, edited) ? { ...current, [id]: edited } : current;
    }, plant.baking),
  };
}

export function arrangedRoutes({ routes }: Pick<Plant, "routes">, texts: PanelTexts): Route[] {
  const arrangement = texts[plantFields.stops];
  return arrangement === undefined ? routes : readRoutes(arrangement);
}

export function writeRoutes(routes: readonly Route[]): string {
  return routes.map(({ id, leavesAt, customerIds }) => [id, leavesAt, ...customerIds].join(" ")).join("\n");
}

function readRoutes(arrangement: string): Route[] {
  return arrangement
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const [id = "", leavesAt, ...customerIds] = line.split(" ");
      return { id, leavesAt: Number(leavesAt), customerIds };
    });
}

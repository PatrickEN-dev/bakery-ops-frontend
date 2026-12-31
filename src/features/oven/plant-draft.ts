import type { PanelEntries, PanelTexts } from "@/components/side-panel/panel-draft";
import type { Product } from "@/domain/catalog";
import { bakingOf, nightMinutes, type Baking, type Plant, type Route } from "@/domain/plant";

export type PlantNumber =
  | "ovens"
  | "changeMinutes"
  | "carts"
  | "mixingMinutes"
  | "coldRestHours"
  | "warmUpMinutes"
  | "heatingMinutes"
  | "packingMinutes"
  | "loadingMinutes"
  | "mixerGrams";

export const BREAD_NUMBERS = ["unitsPerCart", "minutes", "celsius", "coolingMinutes"] as const;

export type BreadNumber = (typeof BREAD_NUMBERS)[number];

export type BakedProduct = { product: Product; baking: Baking };

export const plantFields = {
  ovenFrom: "oven-from",
  ovenUntil: "oven-until",
  leavesAt: (routeId: string) => `leaves-at/${routeId}`,
  stops: "stops",
  ofBread: (number: BreadNumber, productId: string) => `${number}/${productId}`,
} as const;

export function bakedProducts(plant: Plant, products: readonly Product[]): BakedProduct[] {
  return products.flatMap((product) => {
    const baking = bakingOf(plant, product);
    return baking ? [{ product, baking }] : [];
  });
}

export function hasChanged(saved: Baking, edited: Baking): boolean {
  return BREAD_NUMBERS.some((number) => saved[number] !== edited[number]);
}

export function withEntries(
  plant: Plant,
  products: readonly Product[],
  { changes, texts }: PanelEntries,
): Plant {
  const numberOf = (key: PlantNumber) => changes[key] ?? plant[key];
  const timeOf = (key: string, saved: number) => nightMinutes(texts[key] ?? "") ?? saved;
  return {
    ...plant,
    ovens: numberOf("ovens"),
    changeMinutes: numberOf("changeMinutes"),
    ovenFrom: timeOf(plantFields.ovenFrom, plant.ovenFrom),
    ovenUntil: timeOf(plantFields.ovenUntil, plant.ovenUntil),
    carts: numberOf("carts"),
    mixingMinutes: numberOf("mixingMinutes"),
    coldRestHours: numberOf("coldRestHours"),
    warmUpMinutes: numberOf("warmUpMinutes"),
    heatingMinutes: numberOf("heatingMinutes"),
    packingMinutes: numberOf("packingMinutes"),
    loadingMinutes: numberOf("loadingMinutes"),
    mixerGrams: numberOf("mixerGrams"),
    routes: arrangedRoutes(plant, texts).map((route) => ({
      ...route,
      leavesAt: timeOf(plantFields.leavesAt(route.id), route.leavesAt),
    })),
    baking: bakedProducts(plant, products).reduce((current, { product: { id }, baking }) => {
      const typed = BREAD_NUMBERS.map(
        (number) => [number, changes[plantFields.ofBread(number, id)] ?? baking[number]] as const,
      );
      const edited = { ...baking, ...Object.fromEntries(typed) };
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

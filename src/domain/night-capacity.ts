import type { BakeNight } from "./bake-nights";
import type { IsoDate } from "./calendar";
import type { Product } from "./catalog";
import type { PlannedDough } from "./dough-plan";
import { cartsNeeded, missingOvenMinutes, type Cart } from "./oven-program";
import { MINUTES_PER_HOUR, type Plant } from "./plant";
import { totalUnits } from "./production-run";
import { shareOf } from "./share";

export type Resource = "mixer" | "shaping" | "carts" | "cold-room" | "oven" | "racks" | "packing";

export type ResourceUse = { resource: Resource; isTime: boolean; needed: number; available: number; share: number };

type NightThatDoesNotFit = { productionDate: IsoDate; missingCarts: number; missingMinutes: number };

const TIGHT_SHARE = 0.9;

export function nightCapacity(carts: readonly Cart[], doughs: readonly PlannedDough[], plant: Plant): ResourceUse[] {
  if (carts.length === 0) return [];
  const resting = carts.filter(({ baking }) => baking.restsInTheCold);
  const shaped = resting.length > 0 ? resting : carts;
  const mixed = doughs.filter(({ productId }) => shaped.some((cart) => cart.productId === productId));
  const doughMinutes = Math.max(...mixed.map(({ readyBy }) => readyBy)) - plant.doughFrom;
  const firstToPack = Math.min(...carts.map(readyToPackAt));
  const lastToPack = Math.max(...carts.map(({ neededAt, baking }) => neededAt + baking.coolingMinutes));
  const ovenMinutes = carts.reduce((total, { baking }) => total + baking.minutes + plant.changeMinutes, 0);
  const minutes = (resource: Resource, needed: number, available: number) =>
    amountOf(resource, true, Math.ceil(needed), Math.max(1, available));
  return [
    minutes(
      "mixer",
      mixed.reduce((total, dough) => total + dough.minutes, 0),
      doughMinutes,
    ),
    minutes("shaping", (totalUnits(shaped) / plant.shapedPerHour) * MINUTES_PER_HOUR, doughMinutes),
    amountOf("carts", false, carts.length, plant.carts),
    amountOf("cold-room", false, resting.length, plant.coldRoomCarts),
    minutes("oven", ovenMinutes / plant.ovens, plant.ovenUntil - plant.ovenFrom),
    amountOf("racks", false, mostRacksAtOnce(carts, plant), plant.coolingRacks),
    minutes(
      "packing",
      (totalUnits(carts) / plant.packedPerHour) * MINUTES_PER_HOUR,
      lastToPack + plant.packingMinutes - firstToPack,
    ),
  ];
}

export function tightest(uses: readonly ResourceUse[]): ResourceUse | null {
  return uses.toSorted((a, b) => b.share - a.share)[0] ?? null;
}

export function isBeyond({ share }: Pick<ResourceUse, "share">): boolean {
  return share > 1;
}

export function isTight({ share }: Pick<ResourceUse, "share">): boolean {
  return share >= TIGHT_SHARE;
}

export function piecesPerHour(carts: readonly Cart[], { ovens, changeMinutes }: Plant): number {
  const minutes = carts.reduce((total, { baking }) => total + baking.minutes + changeMinutes, 0);
  return Math.round((shareOf(totalUnits(carts), minutes) * MINUTES_PER_HOUR * ovens) / 10) * 10;
}

export function nightsThatDoNotFit(
  nights: readonly BakeNight[],
  products: readonly Product[],
  plant: Plant,
): NightThatDoesNotFit[] {
  return nights
    .map(({ productionDate, regular, booked }) => {
      const quantities = [...regular, ...booked];
      return {
        productionDate,
        missingCarts: Math.max(0, cartsNeeded(quantities, products, plant) - plant.carts),
        missingMinutes: missingOvenMinutes(quantities, products, plant),
      };
    })
    .filter(({ missingCarts, missingMinutes }) => missingCarts > 0 || missingMinutes > 0);
}

function readyToPackAt({ outAt, baking }: Cart): number {
  return outAt + baking.coolingMinutes;
}

function mostRacksAtOnce(carts: readonly Cart[], { packingMinutes }: Plant): number {
  const occupied = carts.map((cart) => ({ from: cart.outAt, to: readyToPackAt(cart) + packingMinutes }));
  return Math.max(...occupied.map(({ from: at }) => occupied.filter(({ from, to }) => from <= at && at < to).length));
}

function amountOf(resource: Resource, isTime: boolean, needed: number, available: number): ResourceUse {
  return { resource, isTime, needed, available, share: shareOf(needed, available) };
}

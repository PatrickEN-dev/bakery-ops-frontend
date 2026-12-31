import { minutesAfterMidnightOf } from "./calendar";
import {
  CART_STEPS,
  cartStatus,
  isBlocked,
  isLostWhole,
  lostUnitsOfCart,
  ovenStopSpans,
  type BreadLoss,
  type CartStatus,
  type CartStep,
  type NightFloor,
  type Reading,
} from "./night-floor";
import { cartsAfterStops, type Cart } from "./oven-program";
import type { Plant } from "./plant";

export type CartOnTheFloor = {
  cart: Cart;
  plan: Cart;
  delayMinutes: number;
  status: CartStatus;
  readings: Reading[];
  doughAt: number | null;
  leftColdAt: number | null;
  bakedAt: number | null;
  losses: BreadLoss[];
  remainingUnits: number;
  isLost: boolean;
  isBlocked: boolean;
};

export const CART_STAGES = ["toMake", "inTheCold", "toBake", "cooling", "packed"] as const;

type CartStage = (typeof CART_STAGES)[number];

type BakedCart = Pick<CartOnTheFloor, "plan" | "bakedAt" | "isLost">;

export function cartsOnTheFloor(
  carts: readonly Cart[],
  floor: NightFloor,
  plant: Plant,
  now?: number,
): CartOnTheFloor[] {
  const afterStops = cartsAfterStops(carts, plant, ovenStopSpans(floor, now));
  return carts.map((plan, index) => {
    const record = floor.carts.find(({ cartNumber }) => cartNumber === plan.number);
    const status = cartStatus(record, plan.baking);
    const minuteOf = (at: string | undefined) =>
      at === undefined ? null : minutesAfterMidnightOf(floor.productionDate, new Date(at));
    const minuteOfStep = (step: CartStep) => minuteOf(status.done.find((done) => done.step === step)?.at);
    const bakedAt = minuteOfStep("baked");
    const losses = floor.losses.filter(({ cartNumber }) => cartNumber === plan.number);
    const isLost = isLostWhole(losses, plan);
    const lastLoss = losses.at(-1);
    const cart = bakedAt === null ? (afterStops[index] ?? plan) : plan;
    return {
      cart,
      plan,
      delayMinutes: cart.outAt - plan.outAt,
      status: isLost ? { ...status, next: null, heldAt: null } : status,
      readings: record?.readings ?? [],
      doughAt: minuteOfStep("dough"),
      leftColdAt: minuteOf(record?.leftColdAt),
      bakedAt,
      losses,
      remainingUnits: isLost ? plan.units : plan.units - lostUnitsOfCart(losses, plan.number),
      isLost,
      isBlocked: isLost && lastLoss !== undefined && isBlocked(lastLoss),
    };
  });
}

export function nextCart(carts: readonly CartOnTheFloor[]): CartOnTheFloor | undefined {
  const free = carts.filter(({ status }) => !status.heldAt);
  return CART_STEPS.flatMap((step) => free.filter(({ status }) => status.next === step)).at(0);
}

export function waitsForTheOven({ bakedAt, isLost }: Pick<CartOnTheFloor, "bakedAt" | "isLost">): boolean {
  return bakedAt === null && !isLost;
}

export function isInTheCold({ cart, readings, doughAt, leftColdAt, isLost }: CartOnTheFloor): boolean {
  const wasInTheOven = readings.some(({ step }) => step === "baked");
  return cart.baking.restsInTheCold && doughAt !== null && leftColdAt === null && !wasInTheOven && !isLost;
}

export function stageOf(entry: CartOnTheFloor): CartStage | null {
  const { cart, status, doughAt, leftColdAt, bakedAt, isLost } = entry;
  if (isLost) return null;
  if (status.next === null) return "packed";
  if (bakedAt !== null) return "cooling";
  if (isInTheCold(entry)) return "inTheCold";
  return leftColdAt === null && doughAt === null && cart.baking.restsInTheCold ? "toMake" : "toBake";
}

export function cartPassedOver(carts: readonly CartOnTheFloor[], passing: CartOnTheFloor): CartOnTheFloor | undefined {
  const goesInAfter = (later: CartOnTheFloor, earlier: CartOnTheFloor) => later.cart.inAt >= earlier.cart.outAt;
  return carts.find(
    (waiting) =>
      waitsForTheOven(waiting) &&
      goesInAfter(passing, waiting) &&
      !carts.some((other) => other.bakedAt !== null && goesInAfter(other, waiting)),
  );
}

export function cartLeftBehind({ plan, bakedAt }: BakedCart, others: readonly BakedCart[]): number | null {
  if (bakedAt === null) return null;
  const left = others.find(
    (other) => !other.isLost && plan.inAt >= other.plan.outAt && other.bakedAt !== null && other.bakedAt > bakedAt,
  );
  return left?.plan.number ?? null;
}

import { minutesAfterMidnightOf } from "./calendar";
import {
  CART_STEPS,
  cartStatus,
  isBlocked,
  isLostWhole,
  lostUnitsOfCart,
  stoppedMinutesAfter,
  type BreadLoss,
  type CartStatus,
  type CartStep,
  type NightFloor,
  type Reading,
} from "./night-floor";
import type { Cart } from "./oven-program";

export type CartOnTheFloor = {
  cart: Cart;
  delayMinutes: number;
  status: CartStatus;
  readings: Reading[];
  doughAt: number | null;
  bakedAt: number | null;
  losses: BreadLoss[];
  remainingUnits: number;
  isLost: boolean;
  isBlocked: boolean;
};

export function cartsOnTheFloor(carts: readonly Cart[], floor: NightFloor): CartOnTheFloor[] {
  const delay = stoppedMinutesAfter(Math.min(...carts.map(({ inAt }) => inAt)), floor);
  return carts.map((cart) => {
    const record = floor.carts.find(({ cartNumber }) => cartNumber === cart.number);
    const status = cartStatus(record, cart.baking);
    const minuteOf = (step: CartStep) => {
      const reading = status.done.find((done) => done.step === step);
      return reading ? minutesAfterMidnightOf(floor.productionDate, new Date(reading.at)) : null;
    };
    const bakedAt = minuteOf("baked");
    const losses = floor.losses.filter(({ cartNumber }) => cartNumber === cart.number);
    const isLost = isLostWhole(losses, cart);
    const lastLoss = losses.at(-1);
    return {
      cart: bakedAt === null ? delayed(cart, delay) : cart,
      delayMinutes: bakedAt === null ? delay : 0,
      status: isLost ? { ...status, next: null, heldAt: null } : status,
      readings: record?.readings ?? [],
      doughAt: minuteOf("dough"),
      bakedAt,
      losses,
      remainingUnits: isLost ? cart.units : cart.units - lostUnitsOfCart(losses, cart.number),
      isLost,
      isBlocked: isLost && lastLoss !== undefined && isBlocked(lastLoss),
    };
  });
}

export function nextCart(carts: readonly CartOnTheFloor[]): CartOnTheFloor | undefined {
  const free = carts.filter(({ status }) => !status.heldAt);
  return CART_STEPS.flatMap((step) => free.filter(({ status }) => status.next === step)).at(0);
}

export function waitsForTheOven({ bakedAt, isLost }: CartOnTheFloor): boolean {
  return bakedAt === null && !isLost;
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

function delayed(cart: Cart, minutes: number): Cart {
  return {
    ...cart,
    outOfTheColdAt: cart.outOfTheColdAt + minutes,
    inAt: cart.inAt + minutes,
    outAt: cart.outAt + minutes,
  };
}

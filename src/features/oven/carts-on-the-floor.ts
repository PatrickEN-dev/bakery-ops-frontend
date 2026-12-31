import {
  CART_STEPS,
  cartStatus,
  isBlocked,
  isLostWhole,
  lostUnitsOfCart,
  stoppedMinutes,
  type BreadLoss,
  type CartStatus,
  type NightFloor,
  type Reading,
} from "@/domain/night-floor";
import type { Cart } from "@/domain/oven-program";

export type CartOnTheFloor = {
  cart: Cart;
  status: CartStatus;
  readings: Reading[];
  losses: BreadLoss[];
  remainingUnits: number;
  isLost: boolean;
  isBlocked: boolean;
};

export function cartsOnTheFloor(carts: readonly Cart[], floor: NightFloor): CartOnTheFloor[] {
  const delay = stoppedMinutes(floor);
  return carts.map((cart) => {
    const record = floor.carts.find(({ cartNumber }) => cartNumber === cart.number);
    const status = cartStatus(record, cart.baking);
    const wasBaked = status.done.some(({ step }) => step === "baked");
    const losses = floor.losses.filter(({ cartNumber }) => cartNumber === cart.number);
    const isLost = isLostWhole(losses, cart);
    const lastLoss = losses.at(-1);
    return {
      cart: wasBaked ? cart : delayed(cart, delay),
      status: isLost ? { ...status, next: null, heldAt: null } : status,
      readings: record?.readings ?? [],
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

function delayed(cart: Cart, minutes: number): Cart {
  return {
    ...cart,
    outOfTheColdAt: cart.outOfTheColdAt + minutes,
    inAt: cart.inAt + minutes,
    outAt: cart.outAt + minutes,
  };
}

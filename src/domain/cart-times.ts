import type { CartOnTheFloor } from "./carts-on-the-floor";
import type { Cart } from "./oven-program";
import { GOOD_REST_HOURS, MINUTES_PER_HOUR, type Plant } from "./plant";

const NEARLY_EMPTY_SHARE = 0.25;

type ColdRest = { minutes: number; judgement: "none" | "short" | "good" | "long" };

export function packingTimes(
  { cart, bakedAt }: Pick<CartOnTheFloor, "cart" | "bakedAt">,
  { packingMinutes }: Pick<Plant, "packingMinutes">,
): { coolAt: number; packBy: number } | null {
  if (bakedAt === null) return null;
  const coolAt = bakedAt + cart.baking.coolingMinutes;
  return { coolAt, packBy: coolAt + packingMinutes };
}

export function isPackingLate(
  entry: Pick<CartOnTheFloor, "cart" | "bakedAt" | "status">,
  plant: Pick<Plant, "packingMinutes">,
  now: number,
): boolean {
  const times = entry.status.next === "packed" ? packingTimes(entry, plant) : null;
  return times !== null && now > times.packBy;
}

export function coldRest({
  cart,
  doughAt,
  leftColdAt,
}: Pick<CartOnTheFloor, "cart" | "doughAt" | "leftColdAt">): ColdRest | null {
  if (!cart.baking.restsInTheCold || doughAt === null) return null;
  const minutes = (leftColdAt ?? cart.outOfTheColdAt) - doughAt;
  return { minutes, judgement: judgeRest(minutes, cart.baking.coldRestHours) };
}

export function isNearlyEmpty({ units, baking }: Pick<Cart, "units" | "baking">): boolean {
  return units <= baking.unitsPerCart * NEARLY_EMPTY_SHARE;
}

function judgeRest(minutes: number, wantedHours: number): ColdRest["judgement"] {
  const { from, to } = GOOD_REST_HOURS;
  if (minutes <= 0) return "none";
  if (minutes < Math.min(from, wantedHours) * MINUTES_PER_HOUR) return "short";
  return minutes > Math.max(to, wantedHours) * MINUTES_PER_HOUR ? "long" : "good";
}

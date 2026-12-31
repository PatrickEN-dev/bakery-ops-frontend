import { coveredDeliveries, isCityClosed, weekdayOf, type IsoDate } from "@/domain/calendar";
import { PAST_SPECIAL_ORDERS } from "@/domain/history";
import type { Order } from "@/domain/production-run";
import type { SpecialOrder } from "@/domain/special-order";
import { pseudoRandomBetween } from "./pseudo-random";

const WEDNESDAY = 3;
const SATURDAY = 6;

const USUAL_SPECIAL_ORDERS = [
  {
    productId: "mozzarella-pizza",
    customerName: "Escola Pé de Amora",
    weekday: WEDNESDAY,
    minimum: 30,
    maximum: 60,
    step: 5,
  },
  {
    productId: "chicken-coxinha",
    customerName: "Marta Luneta",
    weekday: SATURDAY,
    minimum: 500,
    maximum: 900,
    step: 100,
  },
  {
    productId: "brigadeiro",
    customerName: "Buffet Lanterna de Vidro",
    weekday: SATURDAY,
    minimum: 300,
    maximum: 600,
    step: 50,
  },
];

export function pastSpecialUnits(deliveryDate: IsoDate, productId: string): number {
  const usual = USUAL_SPECIAL_ORDERS.find((order) => order.productId === productId);
  if (!usual || weekdayOf(deliveryDate) !== usual.weekday || isCityClosed(deliveryDate)) return 0;
  const { minimum, maximum, step } = usual;
  return Math.round(pseudoRandomBetween(`special/${deliveryDate}/${productId}`, minimum, maximum) / step) * step;
}

export function buildPastSpecialOrders(productionDate: IsoDate): Order[] {
  return USUAL_SPECIAL_ORDERS.map(({ productId }) => {
    const units = coveredDeliveries(productionDate).reduce((sum, date) => sum + pastSpecialUnits(date, productId), 0);
    return { customerId: PAST_SPECIAL_ORDERS, productId, units, originalUnits: units };
  });
}

export function specialOrdersOfPastNight(productionDate: IsoDate): SpecialOrder[] {
  return coveredDeliveries(productionDate).flatMap((deliveryDate) =>
    USUAL_SPECIAL_ORDERS.map(({ productId, customerName }) => ({
      id: `past-${deliveryDate}-${productId}`,
      customerName,
      deliveryDate,
      items: [{ productId, units: pastSpecialUnits(deliveryDate, productId) }],
    })).filter(({ items }) => items.some(({ units }) => units > 0)),
  );
}

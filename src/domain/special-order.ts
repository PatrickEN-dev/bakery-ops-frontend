import { addDays, previousProductionDate, type IsoDate, type WorkDays } from "./calendar";
import { findById, type Customer, type Product } from "./catalog";
import { customerNamed } from "./catalog-problems";
import {
  nextNightAfter,
  unitsOf,
  type NightDates,
  type Order,
  type ProductionRun,
  type ProductQuantity,
} from "./production-run";

const MAX_DAYS_AHEAD = 60;

export type SpecialOrder = {
  id: string;
  customerName: string;
  deliveryDate: IsoDate;
  items: ProductQuantity[];
  usualOrder?: { customerId: string; isReplaced: boolean };
};

export type SpecialOrderProblem = "no-name" | "no-answer" | "too-early" | "too-late" | "no-product";

type RunStage = NightDates & Pick<ProductionRun, "stage">;

export function isOfTheNight(
  { deliveryDate }: Pick<SpecialOrder, "deliveryDate">,
  { deliveryDates }: Pick<NightDates, "deliveryDates">,
): boolean {
  return deliveryDates.includes(deliveryDate);
}

export function nightOf(
  order: Pick<SpecialOrder, "deliveryDate">,
  { run, workDays }: { run: NightDates; workDays: WorkDays },
): IsoDate {
  return isOfTheNight(order, run) ? run.productionDate : previousProductionDate(order.deliveryDate, workDays);
}

export function replacedCustomer({ usualOrder }: SpecialOrder): string | null {
  return usualOrder?.isReplaced ? usualOrder.customerId : null;
}

export function customerInTheNight(order: SpecialOrder): string {
  return replacedCustomer(order) ?? order.id;
}

export function ordersReplacingOn(
  deliveryDates: readonly IsoDate[],
  specialOrders: readonly SpecialOrder[],
): SpecialOrder[] {
  return specialOrders.filter(
    (order) => deliveryDates.includes(order.deliveryDate) && replacedCustomer(order) !== null,
  );
}

export function isOpenToChanges(order: SpecialOrder, run: RunStage): boolean {
  return run.stage === "open" || !isOfTheNight(order, run);
}

export function deliveryDatesToChoose(run: RunStage): { first: IsoDate; last: IsoDate } {
  return {
    first: addDays(run.stage === "open" ? run.productionDate : nextNightAfter(run), 1),
    last: addDays(run.productionDate, MAX_DAYS_AHEAD),
  };
}

export function problemsOf(
  { customerName, deliveryDate, items, usualOrder }: SpecialOrder,
  run: RunStage,
  regularCustomers: readonly Customer[],
): SpecialOrderProblem[] {
  const { first, last } = deliveryDatesToChoose(run);
  const problems: SpecialOrderProblem[] = [];
  if (customerName.trim() === "") problems.push("no-name");
  if (!usualOrder && customerNamed(customerName, regularCustomers)) problems.push("no-answer");
  if (deliveryDate < first) problems.push("too-early");
  if (deliveryDate > last) problems.push("too-late");
  if (items.every(({ units }) => units === 0)) problems.push("no-product");
  return problems;
}

export function isSameSpecialOrder(one: SpecialOrder | null, other: SpecialOrder | null): boolean {
  if (!one || !other) return one === other;
  return (
    one.id === other.id &&
    one.customerName === other.customerName &&
    one.deliveryDate === other.deliveryDate &&
    one.usualOrder?.customerId === other.usualOrder?.customerId &&
    one.usualOrder?.isReplaced === other.usualOrder?.isReplaced &&
    one.items.length === other.items.length &&
    one.items.every(({ productId, units }) => unitsOf(other.items, productId) === units)
  );
}

export function salesValueCents(items: readonly ProductQuantity[], products: readonly Product[]): number {
  return items.reduce((total, { productId, units }) => total + units * findById(products, productId).salePriceCents, 0);
}

export function isSpecial({ customerId }: Pick<Order, "customerId">, specialOrders: readonly SpecialOrder[]): boolean {
  return specialOrders.some(({ id }) => id === customerId);
}

export function withSpecialOrders(
  run: ProductionRun,
  specialOrders: readonly SpecialOrder[],
  products: readonly Product[],
): ProductionRun {
  const ofTheNight = specialOrders.filter((order) => isOfTheNight(order, run) && replacedCustomer(order) === null);
  return {
    ...run,
    orders: [
      ...run.orders.filter((order) => !isSpecial(order, specialOrders)),
      ...ofTheNight.flatMap(({ id: customerId, items }) =>
        products.map(({ id: productId }) => {
          const units = unitsOf(items, productId);
          return { customerId, productId, units, originalUnits: units };
        }),
      ),
    ],
  };
}

export function withUsualOrdersReplaced(
  run: ProductionRun,
  specialOrders: readonly SpecialOrder[],
  previousOrders: readonly SpecialOrder[] = [],
): ProductionRun {
  const { deliveryDates } = run;
  const customerIds = ordersReplacingOn(deliveryDates, [...specialOrders, ...previousOrders]).map(replacedCustomer);
  const replaceUnits = ({ replacedUnits, ...order }: Order): Order => {
    const usual = replacedUnits ?? order.units;
    const typedUnits = order.units - expectedUnits(order, usual, deliveryDates, previousOrders);
    const units = Math.max(0, expectedUnits(order, usual, deliveryDates, specialOrders) + typedUnits);
    const isReplaced = deliveryDates.some((date) => itemsReplacing(order.customerId, date, specialOrders));
    return { ...order, units, ...(isReplaced && { replacedUnits: usual }) };
  };
  return {
    ...run,
    orders: run.orders.map((order) => (customerIds.includes(order.customerId) ? replaceUnits(order) : order)),
  };
}

function expectedUnits(
  { customerId, productId }: Pick<Order, "customerId" | "productId">,
  usual: number,
  deliveryDates: readonly IsoDate[],
  specialOrders: readonly SpecialOrder[],
): number {
  const replaced = deliveryDates.flatMap((date) => {
    const items = itemsReplacing(customerId, date, specialOrders);
    return items ? [unitsOf(items, productId)] : [];
  });
  const kept = Math.round((usual * (deliveryDates.length - replaced.length)) / deliveryDates.length);
  return replaced.reduce((total, units) => total + units, kept);
}

export function itemsReplacing(
  customerId: string,
  deliveryDate: IsoDate,
  specialOrders: readonly SpecialOrder[],
): ProductQuantity[] | null {
  const ahead = ordersReplacingOn([deliveryDate], specialOrders).filter((one) => replacedCustomer(one) === customerId);
  return ahead.length > 0 ? ahead.flatMap(({ items }) => items) : null;
}

export function unitsOrderedAhead(
  order: Order,
  deliveryDates: readonly IsoDate[],
  specialOrders: readonly SpecialOrder[],
): number {
  const items = deliveryDates.flatMap((date) => itemsReplacing(order.customerId, date, specialOrders) ?? []);
  return Math.min(order.units, unitsOf(items, order.productId));
}

export function linesOfSpecialOrder(
  order: SpecialOrder,
  specialOrders: readonly SpecialOrder[],
  { deliveryDates, orders }: Pick<ProductionRun, "deliveryDates" | "orders">,
): Order[] {
  if (!isOfTheNight(order, { deliveryDates })) return [];
  const linesOf = (customerId: string) => orders.filter((line) => line.customerId === customerId);
  const replaced = replacedCustomer(order);
  if (replaced === null) return linesOf(order.id);
  const isMixedWithOthers =
    deliveryDates.length > 1 ||
    specialOrders.some(
      (other) =>
        other.id !== order.id && other.deliveryDate === order.deliveryDate && replacedCustomer(other) === replaced,
    );
  return isMixedWithOthers ? [] : linesOf(replaced);
}

import type { SaveSpecialOrder } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { addDays, firstProductionDateFrom, isRealDate, type IsoDate } from "@/domain/calendar";
import type { Customer } from "@/domain/catalog";
import { MAX_UNITS } from "@/domain/production-run";
import {
  isOfTheNight,
  isOpenToChanges,
  isSameSpecialOrder,
  problemsOf,
  replacedCustomer,
  withUsualOrdersReplaced,
  type SpecialOrder,
} from "@/domain/special-order";
import {
  currentCatalog,
  idsOf,
  requireCurrentRun,
  requireKnown,
  requireWholeNumber,
  type DemoState,
} from "./demo-state";

const DAYS_UNTIL_THE_LAST_ORDER = 10;

export function buildSpecialOrders(productionDate: IsoDate): SpecialOrder[] {
  const nextNight = firstProductionDateFrom(addDays(productionDate, 1));
  const nightAfterNext = firstProductionDateFrom(addDays(nextNight, 1));
  return [
    {
      id: "special-1",
      customerName: "Escola Pé de Amora",
      deliveryDate: addDays(productionDate, 1),
      items: [{ productId: "mozzarella-pizza", units: 40 }],
    },
    {
      id: "special-2",
      customerName: "Marta Luneta",
      deliveryDate: addDays(nightAfterNext, 1),
      items: [{ productId: "chicken-coxinha", units: 1_000 }],
    },
    {
      id: "special-3",
      customerName: "Buffet Lanterna de Vidro",
      deliveryDate: firstProductionDateFrom(addDays(productionDate, DAYS_UNTIL_THE_LAST_ORDER)),
      items: [
        { productId: "brigadeiro", units: 500 },
        { productId: "mozzarella-pizza", units: 30 },
      ],
    },
  ];
}

export function customersOfTheNight({ run, specialOrders }: DemoState): Customer[] {
  return specialOrders
    .filter((order) => isOfTheNight(order, run) && replacedCustomer(order) === null)
    .map(({ id, customerName }) => ({ id, name: customerName, shortName: customerName, segment: "special-order" }));
}

export function saveSpecialOrder(state: DemoState, command: SaveSpecialOrder): DemoState {
  const { productionDate, before, after } = command;
  requireCurrentRun(state, productionDate);
  const versions = [before, after].filter((order) => order !== null);
  const [id, ...otherIds] = new Set(idsOf(versions));
  if (id === undefined || otherIds.length > 0) throw new ApiError("unknown-item");
  const stored = state.specialOrders.find((order) => order.id === id) ?? null;
  if (!isSameSpecialOrder(stored, before)) throw new ApiError("stale-values");
  if (!versions.every((order) => isOpenToChanges(order, state.run))) throw new ApiError("run-locked");
  if (after) requireComplete(state, after);
  const isKept = stored !== null && after !== null;
  const specialOrders = isKept
    ? state.specialOrders.map((order) => (order.id === id ? after : order))
    : [...state.specialOrders.filter((order) => order.id !== id), ...(after ? [after] : [])];
  return { ...state, specialOrders, run: withUsualOrdersReplaced(state.run, specialOrders, state.specialOrders) };
}

function requireComplete(state: DemoState, order: SpecialOrder): void {
  if (!isRealDate(order.deliveryDate)) throw new ApiError("unknown-item");
  const [problem] = problemsOf(order, state.run, state.catalogItems.customers);
  if (problem === "too-early" || problem === "too-late") throw new ApiError("unknown-item");
  if (problem) throw new ApiError("incomplete-item");
  requireKnown(
    order.items.map(({ productId }) => productId),
    idsOf(currentCatalog(state).products),
  );
  for (const { units } of order.items) requireWholeNumber(units, MAX_UNITS);
  if (order.usualOrder) requireKnown([order.usualOrder.customerId], idsOf(state.catalogItems.customers));
}

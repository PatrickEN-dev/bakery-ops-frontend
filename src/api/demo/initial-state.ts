import { addDays, coveredDeliveries, previousProductionDate, USUAL_WORK_DAYS, type IsoDate } from "@/domain/calendar";
import { findById, type Catalog, type Ingredient } from "@/domain/catalog";
import { lastPlannedDate, planDeliveriesAfterRun, planOfNight } from "@/domain/planning";
import {
  gramsOf,
  pickingList,
  roundUpToScale,
  type IngredientQuantity,
  type ProductionRun,
} from "@/domain/production-run";
import { gramsUsedUntil } from "@/domain/lots";
import { ingredientNeeds, type IngredientNeed } from "@/domain/purchasing";
import type { Lot } from "@/domain/stock";
import { withSpecialOrders } from "@/domain/special-order";
import { buildCatalog, INITIAL_ITEMS } from "./catalog-data";
import { buildDeliveryRecords, buildRunOrders } from "./demand";
import type { DemoState } from "./demo-state";
import { emptyFloor } from "./floor";
import { leftoversStillMissing, reportedHistory } from "./leftovers";
import { USUAL_DEADLINE } from "./order-deadline";
import { buildPastSpecialOrders } from "./past-special-orders";
import { PLANT } from "./plant-data";
import { pseudoRandomBetween } from "./pseudo-random";
import { datePrices } from "./price-dates";
import { placePurchase, receivePurchase } from "./purchases";
import { confirmDispatch, confirmPicking, confirmProduction } from "./run-steps";
import { buildSpecialOrders } from "./special-orders";
import { initialUpkeep } from "./upkeep";

const FIRST_PURCHASE_NUMBER = 1_041;
const FLOUR_SLACK_GRAMS = 10_000;
const YEAST_ON_THE_WAY = { ingredientId: "fresh-yeast", packs: 2 };
const YEAST_SUPPLIER_ID = "yeast-maker";
const RECEIVED_SUPPLIER_ID = "mill";
const YEAST_SHORTAGE_GRAMS = 8_000;
const BOUGHT_FOR_EACH_ORDER = "chicken";
const LEAST_GRAMS: Record<string, number> = { "condensed-milk": 5_000, "chocolate-powder": 1_000 };
const NOT_USED_IN_TIME = { ingredientId: "cheese", expiresInDays: 4, grams: 3_000 };
const USUAL_SHELF_LIFE_DAYS = 90;
const DAYS_SINCE_A_PRICE = { least: 3, most: 24 };
const RECEIVED_ITEMS = [
  { ingredientId: "wheat-flour", packs: 40 },
  { ingredientId: "brioche-premix", packs: 3 },
];

export function createInitialState(productionDate: IsoDate, latest?: Date): DemoState {
  const catalog = buildCatalog("en");
  const previousDate = previousProductionDate(productionDate);
  const beforeDelivery = (time: string) => earlierOf(timestamp(addDays(previousDate, 1), time), latest);
  const previousDeliveries = coveredDeliveries(previousDate);
  const records = previousDeliveries.flatMap((date) => buildDeliveryRecords(date, catalog));
  const produced = catalog.products.map(({ id: productId }) => ({
    productId,
    units: records.reduce(
      (total, record) => (record.productId === productId ? total + record.producedUnits : total),
      0,
    ),
  }));
  const picked = pickingList(produced, catalog);
  const deliveryDates = coveredDeliveries(productionDate);
  const run: ProductionRun = {
    productionDate,
    deliveryDates,
    stage: "open",
    orders: buildRunOrders(deliveryDates, catalog),
  };
  const specialOrders = buildSpecialOrders(productionDate);
  const leftovers = leftoversStillMissing(productionDate);

  const opening: DemoState = {
    startedOn: productionDate,
    run: {
      productionDate: previousDate,
      deliveryDates: previousDeliveries,
      stage: "open",
      orders: [...buildRunOrders(previousDeliveries, catalog), ...buildPastSpecialOrders(previousDeliveries)],
    },
    closedDeliveries: [],
    closedLosses: [],
    pastNights: [],
    planAdjustments: [],
    specialOrders: [],
    leftovers,
    plant: PLANT,
    floor: emptyFloor(previousDate),
    catalogItems: INITIAL_ITEMS,
    openingLots: openingLots(
      targetBalances({ startedOn: productionDate, run, closedDeliveries: [], specialOrders, leftovers }, catalog),
      picked,
      run,
    ),
    openPurchases: [],
    cancelledPurchases: [],
    receipts: [],
    nextPurchaseNumber: FIRST_PURCHASE_NUMBER,
    nextItemNumber: 1,
    earlierPrices: [],
    movements: [],
    stepMovementIds: {},
    orderDeadline: USUAL_DEADLINE,
    openingPlan: planOfNight({
      run,
      workDays: USUAL_WORK_DAYS,
      products: catalog.products,
      history: reportedHistory({ startedOn: productionDate, run, closedDeliveries: [], leftovers }),
      adjustments: [],
      specialOrders,
    }),
    planNotes: [],
    workDays: USUAL_WORK_DAYS,
    upkeep: initialUpkeep(productionDate),
  };
  const { least, most } = DAYS_SINCE_A_PRICE;
  const placed = placePurchase(
    datePrices(opening, ({ id }) =>
      addDays(productionDate, -Math.round(pseudoRandomBetween(`price/${id}`, least, most))),
    ),
    { supplierId: RECEIVED_SUPPLIER_ID, items: RECEIVED_ITEMS },
    timestamp(previousDate, "08:10"),
  );
  const received = placed.openPurchases.reduce(
    (state, { id: purchaseId, items }) =>
      receivePurchase(
        state,
        {
          purchaseId,
          items: items.map((item) => ({
            ...item,
            expiresOn: addDays(previousDate, shelfLifeOf(findById(catalog.ingredients, item.ingredientId))),
            lotCode: lotCodeOf(`${item.ingredientId}/received`),
          })),
        },
        timestamp(previousDate, "10:25"),
      ),
    placed,
  );
  const pickedState = confirmPicking(
    received,
    { productionDate: previousDate, picked },
    timestamp(previousDate, "14:05"),
  );
  const producedState = confirmProduction(
    pickedState,
    { productionDate: previousDate, produced },
    beforeDelivery("04:20"),
  );
  const closed = confirmDispatch(
    producedState,
    { productionDate: previousDate, dispatched: producedState.run.orders },
    beforeDelivery("05:55"),
  );
  const ordered = placePurchase(
    closed,
    { supplierId: YEAST_SUPPLIER_ID, items: [YEAST_ON_THE_WAY] },
    timestamp(previousDate, "16:30"),
  );
  return {
    ...ordered,
    run,
    closedDeliveries: [],
    closedLosses: [],
    specialOrders,
    floor: emptyFloor(productionDate),
    receipts: [],
    stepMovementIds: {},
  };
}

function targetBalances(
  start: Pick<DemoState, "startedOn" | "run" | "closedDeliveries" | "specialOrders" | "leftovers">,
  catalog: Catalog,
): { need: IngredientNeed; grams: number }[] {
  const { specialOrders } = start;
  const workDays = USUAL_WORK_DAYS;
  const run = withSpecialOrders(start.run, specialOrders, catalog.products);
  const history = reportedHistory(start);
  const plannedDeliveries = planDeliveriesAfterRun({
    run,
    workDays,
    products: catalog.products,
    history,
    adjustments: [],
    specialOrders,
  });
  const stock = { balances: [], openPurchases: [], receipts: [], movements: [], lots: [] };
  return ingredientNeeds({ catalog, run, workDays, plannedDeliveries, specialOrders, stock }).map((need) => {
    const neededGrams = need.pendingGrams + need.minimumGrams;
    return { need, grams: roundUpToScale(targetGrams(need.ingredient.id, neededGrams)) };
  });
}

function targetGrams(ingredientId: string, neededGrams: number): number {
  if (ingredientId === "wheat-flour") return neededGrams + FLOUR_SLACK_GRAMS;
  if (ingredientId === YEAST_ON_THE_WAY.ingredientId) return neededGrams - YEAST_SHORTAGE_GRAMS;
  if (ingredientId === BOUGHT_FOR_EACH_ORDER) return 0;
  return Math.max(
    LEAST_GRAMS[ingredientId] ?? 0,
    neededGrams * pseudoRandomBetween(`balance/${ingredientId}`, 1.2, 1.7),
  );
}

function openingLots(
  targets: ReturnType<typeof targetBalances>,
  picked: IngredientQuantity[],
  run: ProductionRun,
): Lot[] {
  const { productionDate } = run;
  return targets.flatMap(({ need, grams: targetGrams }): Lot[] => {
    const { ingredient } = need;
    const { id: ingredientId, packGrams } = ingredient;
    const receivedPacks = RECEIVED_ITEMS.find((item) => item.ingredientId === ingredientId)?.packs ?? 0;
    const pickedGrams = gramsOf(picked, ingredientId);
    const grams = targetGrams + pickedGrams - receivedPacks * packGrams;
    const lotReceivedOn = (receivedOn: IsoDate, lotGrams: number): Lot => ({
      id: `opening-${ingredientId}-${receivedOn}`,
      ingredientId,
      code: lotCodeOf(`${ingredientId}/${receivedOn}`),
      receivedOn,
      expiresOn: addDays(receivedOn, shelfLifeOf(ingredient)),
      grams: lotGrams,
      uses: [],
    });
    const daysOnTheShelf = Math.round(pseudoRandomBetween(`shelf/${ingredientId}`, 2, 8));
    const usual = addDays(productionDate, -daysOnTheShelf);
    if (ingredientId !== NOT_USED_IN_TIME.ingredientId) return grams > 0 ? [lotReceivedOn(usual, grams)] : [];
    const expiresOn = addDays(productionDate, NOT_USED_IN_TIME.expiresInDays);
    const usedInTime = pickedGrams + gramsUsedUntil(expiresOn, need, lastPlannedDate(run, USUAL_WORK_DAYS));
    const forgotten = Math.min(grams, usedInTime + NOT_USED_IN_TIME.grams);
    return [
      lotReceivedOn(addDays(expiresOn, -shelfLifeOf(ingredient)), forgotten),
      lotReceivedOn(usual, grams - forgotten),
    ];
  });
}

function shelfLifeOf({ shelfLifeDays = USUAL_SHELF_LIFE_DAYS }: Ingredient): number {
  return shelfLifeDays;
}

function lotCodeOf(seed: string): string {
  return String(Math.round(pseudoRandomBetween(`lot/${seed}`, 1_000, 9_999)));
}

function earlierOf(planned: string, latest?: Date): string {
  return latest && latest < new Date(planned) ? latest.toISOString() : planned;
}

function timestamp(date: IsoDate, time: string): string {
  return `${date}T${time}:00-03:00`;
}

import type { BakeryApi } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { bakeryDateOf, firstProductionDateFrom, type IsoDate } from "@/domain/calendar";
import { applyChanges } from "./apply-changes";
import { saveBreadLoss } from "./bread-losses";
import { buildCatalog } from "./catalog-data";
import { changeCatalog } from "./change-catalog";
import { balancesOf, currentRun, lotsOf, type DemoState } from "./demo-state";
import * as floor from "./floor";
import { createInitialState } from "./initial-state";
import { recordLeftovers, reportedHistory } from "./leftovers";
import { withNewIds } from "./new-ids";
import { openNextNight } from "./next-night";
import * as nightRecords from "./night-records";
import { acceptLateOrders, saveClosingTime } from "./order-deadline";
import { pastLosses } from "./past-losses";
import { pastNights } from "./past-nights";
import { withPriceDates } from "./price-dates";
import * as purchases from "./purchases";
import * as runSteps from "./run-steps";
import { customersOfTheNight, saveSpecialOrder } from "./special-orders";
import { everyStoreroomLoss } from "./storeroom-losses";
import { saveUpkeep } from "./upkeep";
import { saveWorkDays } from "./work-days";

const STORAGE_KEY = "bakery-ops-demo";
const STATE_VERSION = 16;
const MILLISECONDS_TO_CLOSE_AFTER_MIDNIGHT = 12 * 60 * 60 * 1_000;

type DemoStorage = Pick<Storage, "getItem" | "setItem">;
type StoredState = { version: number; state: DemoState };
type DemoStart = { state: DemoState; today: IsoDate; oldestOpenDay: IsoDate };
type DemoApiOptions = { openStorage: () => DemoStorage; now: () => Date };

export function createDemoApi({ openStorage, now }: DemoApiOptions): BakeryApi {
  let start: DemoStart | undefined;

  function read(): DemoState {
    start ??= startAt(now());
    const stored = readStored(openStorage);
    if (stored && stored.run.productionDate >= start.oldestOpenDay) return stored;
    if (!stored || stored.closedDeliveries.length === 0) return start.state;
    return openNextNight(stored, start.today);
  }

  function update(command: (state: DemoState) => DemoState): void {
    const stored: StoredState = { version: STATE_VERSION, state: command(read()) };
    try {
      openStorage().setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      throw new ApiError("storage-unavailable");
    }
  }

  const timestamp = () => now().toISOString();

  return {
    onChangeElsewhere: (listener) => {
      const notify = ({ key }: StorageEvent) => {
        if (key === STORAGE_KEY || key === null) listener();
      };
      addEventListener("storage", notify);
      return () => removeEventListener("storage", notify);
    },

    getCatalog: async (language) => {
      const state = read();
      const catalog = buildCatalog(language, state.catalogItems);
      return { ...catalog, customers: [...catalog.customers, ...customersOfTheNight(state)] };
    },
    getProductionRun: async () => currentRun(read()),
    getPlanAdjustments: async () => read().planAdjustments,
    getSpecialOrders: async () => read().specialOrders,
    getStock: async () => {
      const state = read();
      return {
        balances: balancesOf(state),
        openPurchases: state.openPurchases,
        receipts: state.receipts,
        movements: state.movements.toReversed(),
        lots: lotsOf(state),
      };
    },
    getHistory: async () => reportedHistory(read()),
    getPlant: async () => read().plant,
    getNightFloor: async () => read().floor,
    getPastLosses: async () => pastLosses(read()),
    getPastNights: async () => pastNights(read()),
    getStoreroomLosses: async () => everyStoreroomLoss(read()),
    getOrderDeadline: async () => read().orderDeadline,
    getOpeningPlan: async () => read().openingPlan,
    getPlanNotes: async () => read().planNotes,
    getWorkDays: async () => read().workDays,
    getUpkeep: async () => read().upkeep,

    applyChanges: async (command) => update((state) => applyChanges(state, command, timestamp())),
    saveSpecialOrder: async (command) => update((state) => saveSpecialOrder(state, command)),
    recordLeftovers: async (command) => update((state) => recordLeftovers(state, command, now())),
    changeCatalog: async (command) => {
      const change = withPriceDates(withNewIds(read(), command), bakeryDateOf(now()));
      update((state) => changeCatalog(state, change, timestamp()));
      return change;
    },
    placePurchase: async (command) => {
      const purchaseId = purchases.nextPurchaseId(read());
      update((state) => purchases.placePurchase(state, command, timestamp()));
      return purchaseId;
    },
    receivePurchase: async (command) => update((state) => purchases.receivePurchase(state, command, timestamp())),
    undoReceipt: async (purchaseId) => update((state) => purchases.undoReceipt(state, purchaseId, timestamp())),
    cancelPurchase: async (purchaseId) => update((state) => purchases.cancelPurchase(state, purchaseId)),
    restorePurchase: async (purchaseId) => update((state) => purchases.restorePurchase(state, purchaseId)),
    confirmPicking: async (command) => update((state) => runSteps.confirmPicking(state, command, timestamp())),
    confirmProduction: async (command) => update((state) => runSteps.confirmProduction(state, command, timestamp())),
    confirmDispatch: async (command) => update((state) => runSteps.confirmDispatch(state, command, timestamp())),
    reopenLastStep: async (command) => update((state) => runSteps.reopenLastStep(state, command, timestamp())),
    recordReading: async (command) => update((state) => floor.recordReading(state, command, timestamp())),
    undoReading: async (command) => update((state) => floor.undoReading(state, command)),
    recordLeftCold: async (command) => update((state) => floor.recordLeftCold(state, command, timestamp())),
    saveDough: async (command) => update((state) => floor.saveDough(state, command)),
    recordRooms: async (command) => update((state) => floor.recordRooms(state, command, timestamp())),
    undoRooms: async (command) => update((state) => floor.undoRooms(state, command)),
    saveBreadLoss: async (command) => update((state) => saveBreadLoss(state, command, timestamp())),
    saveStop: async (command) => update((state) => floor.saveStop(state, command)),
    decideHeldBread: async (command) => update((state) => nightRecords.decideHeldBread(state, command, timestamp())),
    saveDeparture: async (command) => update((state) => nightRecords.saveDeparture(state, command, now())),
    recordCleaning: async (command) => update((state) => nightRecords.recordCleaning(state, command, timestamp())),
    savePlant: async (command) => update((state) => floor.savePlant(state, command)),
    saveClosingTime: async (command) => update((state) => saveClosingTime(state, command)),
    acceptLateOrders: async (command) => update((state) => acceptLateOrders(state, command)),
    saveWorkDays: async (command) => update((state) => saveWorkDays(state, command)),
    saveUpkeep: async (command) => update((state) => saveUpkeep(state, command, now())),
  };
}

export function restartDemo(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } finally {
    location.reload();
  }
}

function readStored(openStorage: () => DemoStorage): DemoState | null {
  try {
    const stored: StoredState | null = JSON.parse(openStorage().getItem(STORAGE_KEY) ?? "null");
    return stored?.version === STATE_VERSION ? stored.state : null;
  } catch {
    return null;
  }
}

function startAt(moment: Date): DemoStart {
  const today = bakeryDateOf(moment);
  const beforeTheNight = new Date(moment.getTime() - MILLISECONDS_TO_CLOSE_AFTER_MIDNIGHT);
  return {
    state: createInitialState(firstProductionDateFrom(today), moment),
    today,
    oldestOpenDay: bakeryDateOf(beforeTheNight),
  };
}

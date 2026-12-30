import type { BakeryApi } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { firstProductionDateFrom, type IsoDate } from "@/domain/calendar";
import { buildCatalog } from "./catalog-data";
import { buildHistory } from "./demand";
import * as commands from "./demo-state";
import type { DemoState } from "./demo-state";
import { createInitialState } from "./initial-state";

const STORAGE_KEY = "bakery-ops-demo";
const STATE_VERSION = 2;
const BAKERY_TIME_ZONE = "America/Sao_Paulo";

type DemoStorage = Pick<Storage, "getItem" | "setItem">;
type StoredState = { version: number; state: DemoState };
type DemoApiOptions = { openStorage: () => DemoStorage; now: () => Date };

export function createDemoApi({ openStorage, now }: DemoApiOptions): BakeryApi {
  let initialState: DemoState | undefined;

  function read(): DemoState {
    initialState ??= createInitialState(firstProductionDateFrom(bakeryDate(now())));
    return readStored(openStorage, initialState.run.productionDate) ?? initialState;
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

    getCatalog: async (language) => buildCatalog(language, read().priceChanges),
    getProductionRun: async () => read().run,
    getPlanAdjustments: async () => read().planAdjustments,
    getStock: async () => {
      const state = read();
      return {
        balances: commands.balancesOf(state),
        openPurchases: state.openPurchases,
        movements: state.movements.toReversed(),
      };
    },
    getHistory: async () => buildHistory(read().run.productionDate, buildCatalog("en")),

    setOrderQuantities: async (command) => update((state) => commands.setOrderQuantities(state, command)),
    setPlannedQuantities: async (command) => update((state) => commands.setPlannedQuantities(state, command)),
    setPrices: async (command) => update((state) => commands.setPrices(state, command)),
    placePurchase: async (command) => update((state) => commands.placePurchase(state, command, timestamp())),
    receivePurchase: async (command) => update((state) => commands.receivePurchase(state, command, timestamp())),
    cancelPurchase: async (purchaseId) => update((state) => commands.cancelPurchase(state, purchaseId)),
    restorePurchase: async (purchaseId) => update((state) => commands.restorePurchase(state, purchaseId)),
    countStock: async (command) => update((state) => commands.countStock(state, command, timestamp())),
    applyChanges: async (command) => update((state) => commands.applyChanges(state, command, timestamp())),
    confirmPicking: async (command) => update((state) => commands.confirmPicking(state, command, timestamp())),
    confirmProduction: async (command) => update((state) => commands.confirmProduction(state, command, timestamp())),
    confirmDispatch: async (command) => update((state) => commands.confirmDispatch(state, command, timestamp())),
    reopenLastStep: async (command) => update((state) => commands.reopenLastStep(state, command, timestamp())),
  };
}

export function restartDemo(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } finally {
    location.reload();
  }
}

function readStored(openStorage: () => DemoStorage, earliestProductionDate: IsoDate): DemoState | null {
  try {
    const stored: StoredState | null = JSON.parse(openStorage().getItem(STORAGE_KEY) ?? "null");
    if (stored?.version !== STATE_VERSION) return null;
    return stored.state.run.productionDate >= earliestProductionDate ? stored.state : null;
  } catch {
    return null;
  }
}

function bakeryDate(moment: Date): IsoDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone: BAKERY_TIME_ZONE }).format(moment);
}

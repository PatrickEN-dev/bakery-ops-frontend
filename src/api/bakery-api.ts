import type { IsoDate, WorkDays } from "@/domain/calendar";
import type { Catalog } from "@/domain/catalog";
import type { CatalogChange } from "@/domain/catalog-change";
import type { DataChange } from "@/domain/data-change";
import type { ReportedDelivery } from "@/domain/history";
import type { LeftoversChange } from "@/domain/leftovers";
import type {
  BreadLoss,
  CartStep,
  CleaningArea,
  Departure,
  HeldOutcome,
  NightFloor,
  OvenStop,
  PastLoss,
} from "@/domain/night-floor";
import type { OrderDeadline } from "@/domain/order-deadline";
import type { PastNight } from "@/domain/past-night";
import type { OpeningPlan, PlanAdjustment, PlanNote, PlanNoteChange } from "@/domain/planning";
import type { Plant } from "@/domain/plant";
import type { CustomerQuantity, IngredientQuantity, ProductionRun, ProductQuantity } from "@/domain/production-run";
import type { SpecialOrder } from "@/domain/special-order";
import type { ArrivedItem, PurchaseItem, Stock } from "@/domain/stock";
import type { StoreroomLoss } from "@/domain/storeroom-losses";
import type { Language } from "@/i18n/languages";

type RunCommand = { productionDate: IsoDate };
type StepCommand = RunCommand & { signedBy?: string };

export type ApplyChanges = RunCommand & { changes: DataChange[]; planNote?: PlanNoteChange };
export type SaveSpecialOrder = RunCommand & { before: SpecialOrder | null; after: SpecialOrder | null };
export type RecordLeftovers = RunCommand & LeftoversChange;
export type ChangeCatalog = RunCommand & CatalogChange & { language: Language };
export type PlacePurchase = { supplierId: string; items: PurchaseItem[]; isHere?: boolean };
export type ReceivePurchase = { purchaseId: string; items: ArrivedItem[] };
export type ConfirmPicking = StepCommand & { picked: IngredientQuantity[] };
export type ConfirmProduction = StepCommand & { produced: ProductQuantity[] };
export type ConfirmDispatch = StepCommand & { dispatched: CustomerQuantity[] };
export type ReopenLastStep = RunCommand;
export type RecordReading = RunCommand & { cartNumber: number; step: CartStep; celsius: number };
export type UndoReading = RunCommand & { cartNumber: number; readings: number };
export type RecordColdRoom = RunCommand & { celsius: number };
export type UndoColdRoom = RunCommand & { readings: number };
export type SaveBreadLoss = RunCommand & { before: BreadLoss | null; after: BreadLoss | null };
export type SaveOvenStop = RunCommand & { before: OvenStop | null; after: OvenStop | null };
export type DecideHeldBread = RunCommand & {
  lossId: string;
  before: HeldOutcome | null;
  after: HeldOutcome | null;
};
export type SaveDeparture = RunCommand & { before: Departure | null; after: Departure | null };
export type RecordCleaning = RunCommand & { area: CleaningArea; isDone: boolean };
export type SavePlant = { before: Plant; after: Plant };
export type SaveClosingTime = { before: number; after: number };
export type AcceptLateOrders = RunCommand;
export type SaveWorkDays = { before: WorkDays; after: WorkDays };

export interface BakeryApi {
  onChangeElsewhere(listener: () => void): () => void;

  getCatalog(language: Language): Promise<Catalog>;
  getProductionRun(): Promise<ProductionRun>;
  getPlanAdjustments(): Promise<PlanAdjustment[]>;
  getSpecialOrders(): Promise<SpecialOrder[]>;
  getStock(): Promise<Stock>;
  getHistory(): Promise<ReportedDelivery[]>;
  getPlant(): Promise<Plant>;
  getNightFloor(): Promise<NightFloor>;
  getPastLosses(): Promise<PastLoss[]>;
  getPastNights(): Promise<PastNight[]>;
  getStoreroomLosses(): Promise<StoreroomLoss[]>;
  getOrderDeadline(): Promise<OrderDeadline>;
  getOpeningPlan(): Promise<OpeningPlan>;
  getPlanNotes(): Promise<PlanNote[]>;
  getWorkDays(): Promise<WorkDays>;

  applyChanges(command: ApplyChanges): Promise<void>;
  saveSpecialOrder(command: SaveSpecialOrder): Promise<void>;
  recordLeftovers(command: RecordLeftovers): Promise<void>;
  changeCatalog(command: ChangeCatalog): Promise<CatalogChange>;
  placePurchase(command: PlacePurchase): Promise<string>;
  receivePurchase(command: ReceivePurchase): Promise<void>;
  undoReceipt(purchaseId: string): Promise<void>;
  cancelPurchase(purchaseId: string): Promise<void>;
  restorePurchase(purchaseId: string): Promise<void>;
  confirmPicking(command: ConfirmPicking): Promise<void>;
  confirmProduction(command: ConfirmProduction): Promise<void>;
  confirmDispatch(command: ConfirmDispatch): Promise<void>;
  reopenLastStep(command: ReopenLastStep): Promise<void>;
  recordReading(command: RecordReading): Promise<void>;
  undoReading(command: UndoReading): Promise<void>;
  recordColdRoom(command: RecordColdRoom): Promise<void>;
  undoColdRoom(command: UndoColdRoom): Promise<void>;
  saveBreadLoss(command: SaveBreadLoss): Promise<void>;
  saveOvenStop(command: SaveOvenStop): Promise<void>;
  decideHeldBread(command: DecideHeldBread): Promise<void>;
  saveDeparture(command: SaveDeparture): Promise<void>;
  recordCleaning(command: RecordCleaning): Promise<void>;
  savePlant(command: SavePlant): Promise<void>;
  saveClosingTime(command: SaveClosingTime): Promise<void>;
  acceptLateOrders(command: AcceptLateOrders): Promise<void>;
  saveWorkDays(command: SaveWorkDays): Promise<void>;
}

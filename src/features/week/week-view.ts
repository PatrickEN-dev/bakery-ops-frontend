import type { IsoDate } from "@/domain/calendar";
import type { Product } from "@/domain/catalog";
import type { PlannedQuantity } from "@/domain/planning";

export type PlannedCell = PlannedQuantity & { deliveryDate: IsoDate; product: Product; batches: number };

export type PlannedDay = {
  deliveryDate: IsoDate;
  productionDate: IsoDate;
  cells: PlannedCell[];
};

export type RunQuantity = { product: Product; units: number; batches: number };

export type WeekViewProps = {
  productionDate: IsoDate;
  runDeliveries: IsoDate[];
  runQuantities: RunQuantity[];
  days: PlannedDay[];
  onPlan: (cell: PlannedCell, units: number | null) => Promise<void>;
  onSelect?: (cell: PlannedCell) => void;
};

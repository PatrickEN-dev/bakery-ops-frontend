import { NumberField } from "@/components/number-field";
import { SegmentScale } from "@/components/segment-scale";
import { isHoliday, isPayday, type IsoDate } from "@/domain/calendar";
import type { Product } from "@/domain/catalog";
import type { PlannedDelivery, PlannedQuantity } from "@/domain/planning";
import { MAX_UNITS } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

export type PlannedCell = PlannedQuantity & { deliveryDate: IsoDate; batches: number };

export type WeekRow = {
  product: Product;
  runUnits: number;
  runBatches: number;
  planned: PlannedCell[];
  weekUnits: number;
};

export type SelectedQuantity = { deliveryDate: IsoDate; productId: string };

export type PlanQuantity = (
  deliveryDate: IsoDate,
  productId: string,
  units: number | null,
) => Promise<void>;

export type WeekViewProps = {
  rows: WeekRow[];
  productionDate: IsoDate;
  runDeliveries: IsoDate[];
  plannedDeliveries: PlannedDelivery[];
  onPlan: PlanQuantity;
  onSelect: (selected: SelectedQuantity) => void;
};

type PlannedFieldProps = Pick<WeekViewProps, "onPlan" | "onSelect"> & {
  product: Product;
  cell: PlannedCell;
  className?: string;
};

export function PlannedField({ product, cell, onPlan, onSelect, className }: PlannedFieldProps) {
  const { messages, format } = useLocalization();
  const { deliveryDate, units, isAdjusted } = cell;
  return (
    <NumberField
      kind="units"
      label={messages.week.quantityLabel(product.name, format.fullDate(deliveryDate))}
      value={units}
      maximum={MAX_UNITS}
      isEdited={isAdjusted}
      onCommit={(typedUnits) => onPlan(deliveryDate, product.id, typedUnits)}
      onClear={() => onPlan(deliveryDate, product.id, null)}
      onSelect={() => onSelect({ deliveryDate, productId: product.id })}
      className={className}
    />
  );
}

export function DayFlags({ date }: { date: IsoDate }) {
  const { messages } = useLocalization();
  if (isHoliday(date)) return <strong className="font-semibold text-ink">{messages.week.holiday}</strong>;
  if (isPayday(date)) return <strong className="font-semibold text-ink">{messages.week.payday}</strong>;
  return null;
}

export function longestBatchesIn(rows: WeekRow[]): number {
  return Math.max(...rows.flatMap(({ runBatches, planned }) => [runBatches, ...planned.map(({ batches }) => batches)]));
}

export function DayScale({ batches, longest }: { batches: number; longest: number }) {
  return <SegmentScale value={batches} longest={longest} className="h-2.5 justify-end" />;
}

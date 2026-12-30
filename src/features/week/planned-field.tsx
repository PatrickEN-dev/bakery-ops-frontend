import { Undo2 } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/button";
import { BatchMarks } from "@/components/marks";
import { NumberField } from "@/components/number-field";
import { MAX_UNITS } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import type { PlannedCell, WeekViewProps } from "./week-view";

type PlannedFieldProps = Pick<WeekViewProps, "onPlan" | "onSelect"> & {
  cell: PlannedCell;
  look: "box" | "tallCell";
};

export function PlannedField({ cell, look, onPlan, onSelect }: PlannedFieldProps) {
  const { messages, format } = useLocalization();
  const text = messages.week;
  const input = useRef<HTMLInputElement>(null);
  const { product, deliveryDate, units, isAdjusted } = cell;
  const label = text.quantityLabel(product.name, format.fullDate(deliveryDate));

  function goBackToAverage() {
    input.current?.focus();
    void onPlan(cell, null);
  }

  const field = (
    <NumberField
      ref={input}
      kind="units"
      look={look}
      label={label}
      value={units}
      maximum={MAX_UNITS}
      isEdited={isAdjusted}
      onCommit={(typedUnits) => onPlan(cell, typedUnits)}
      onClear={() => onPlan(cell, null)}
      onSelect={() => onSelect?.(cell)}
      className={look === "box" ? "w-28" : undefined}
    />
  );

  if (look === "box") {
    return (
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
        {product.name}
        {field}
        <span>
          {isAdjusted && (
            <Button variant="link" aria-label={text.useAverageLabel(label)} onClick={goBackToAverage}>
              {text.useAverage}
            </Button>
          )}
        </span>
        <BatchMarks batches={cell.batches} look="planned" className="justify-end self-start" />
      </div>
    );
  }

  return (
    <div className="relative">
      {field}
      <BatchMarks
        batches={cell.batches}
        look="planned"
        className="pointer-events-none absolute inset-x-2 bottom-2 justify-end roomy:inset-x-3"
      />
      {isAdjusted && (
        <Button
          variant="icon"
          aria-label={text.useAverageLabel(label)}
          title={text.useAverage}
          onClick={goBackToAverage}
          className="absolute top-1.5 left-0.5 z-6"
        >
          <Undo2 aria-hidden="true" className="size-3.5" />
        </Button>
      )}
    </div>
  );
}

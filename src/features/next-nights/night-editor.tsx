import { Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { focusFieldOfRow, focusPanelTitle, focusRefusedField } from "@/components/move-focus";
import { SegmentedControl } from "@/components/segmented-control";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { UnitsTotal } from "@/components/side-panel/units-total";
import type { SavedChange } from "@/components/saved-change-notice";
import { TextField } from "@/components/text-field";
import { reasonsOfAverage } from "@/domain/average-reasons";
import { needsCheck, type BakeNight } from "@/domain/bake-nights";
import { isHoliday, isPayday, isSpecialDay, type IsoDate } from "@/domain/calendar";
import { findById, type Product } from "@/domain/catalog";
import type { DataChange } from "@/domain/data-change";
import type { ReportedDelivery } from "@/domain/history";
import { missingOvenMinutes } from "@/domain/oven-program";
import { MAX_PLAN_NOTE_LENGTH, plannedKey, salesExpectedOn, type PlannedQuantity } from "@/domain/planning";
import type { Plant } from "@/domain/plant";
import { MAX_UNITS } from "@/domain/production-run";
import { purchasesCausedBy, type Forecast } from "@/domain/purchasing";
import { ordersReplacingOn } from "@/domain/special-order";
import { describeCausedPurchases } from "@/i18n/describe-purchase";
import { describeTrend } from "@/i18n/describe-trend";
import { useLocalization } from "@/i18n/localization-provider";

const NOTE_FIELD = "note";

type NightEditorProps = {
  night: BakeNight;
  products: Product[];
  forecast: Forecast;
  history: readonly ReportedDelivery[];
  plant: Plant;
  savedNote: string;
  onSaved: (change: SavedChange) => void;
};

export function NightEditor({ night, products, forecast, history, plant, savedNote, onSaved }: NightEditorProps) {
  const localization = useLocalization();
  const { workDays } = forecast;
  const { messages, format } = localization;
  const text = messages.nextNights;
  const { changes, texts, seen, change, changeText, valueSeen } = usePanel();
  const breads = useRef<HTMLUListElement>(null);
  const [openedDate, setOpenedDate] = useState(
    night.deliveryDates.find((date) => isSpecialDay(date, workDays)) ?? night.deliveryDates[0],
  );
  const delivery = night.deliveries.find(({ deliveryDate }) => deliveryDate === openedDate) ?? night.deliveries[0];

  const deliveryToConfirm = night.deliveries.find((delivery) => needsCheck(delivery, workDays));
  const savedAdjustment = ({ units, isAdjusted }: PlannedQuantity) => (isAdjusted ? units : null);
  const valueToSave = (quantity: PlannedQuantity, units: number) =>
    units === quantity.suggestedUnits && savedAdjustment(quantity) !== units ? null : units;
  function unitsOfCell(deliveryDate: IsoDate, quantity: PlannedQuantity): number {
    const changed = changes[plannedKey({ deliveryDate, productId: quantity.productId })];
    return changed === undefined ? quantity.units : (changed ?? quantity.suggestedUnits);
  }
  const savedAdjustments = Object.fromEntries(
    night.deliveries.flatMap(({ deliveryDate, quantities }) =>
      quantities.map((quantity) => [
        plannedKey({ deliveryDate, productId: quantity.productId }),
        savedAdjustment(quantity),
      ]),
    ),
  );
  const forecastAfter: Forecast = {
    ...forecast,
    plannedDeliveries: forecast.plannedDeliveries.map((planned) => ({
      ...planned,
      quantities: planned.quantities.map((quantity) => ({
        ...quantity,
        units: unitsOfCell(planned.deliveryDate, quantity),
      })),
    })),
  };
  const nightQuantities = night.deliveries.flatMap(({ deliveryDate, quantities }) =>
    quantities.map((quantity) => ({ ...quantity, units: unitsOfCell(deliveryDate, quantity) })),
  );
  const missingMinutes = missingOvenMinutes([...nightQuantities, ...night.booked], products, plant);

  const adjusted = night.deliveries.flatMap(({ deliveryDate, quantities }) =>
    quantities
      .filter((quantity) => unitsOfCell(deliveryDate, quantity) !== quantity.suggestedUnits)
      .map((quantity) => ({ deliveryDate, quantity })),
  );

  const typedNote = texts[NOTE_FIELD] ?? savedNote;

  function goBackToTheAverage() {
    for (const { deliveryDate, quantity } of adjusted) {
      const key = plannedKey({ deliveryDate, productId: quantity.productId });
      change(key, valueToSave(quantity, quantity.suggestedUnits), savedAdjustment(quantity));
    }
  }

  function describeReasons({ productId }: PlannedQuantity, deliveryDate: IsoDate): string {
    const {
      sales,
      change: trend,
      leftUnits,
    } = reasonsOfAverage(
      salesExpectedOn(deliveryDate, history, forecast.specialOrders),
      productId,
      deliveryDate,
      workDays,
    );
    return [
      ...sales.map(format.units),
      trend && text.selling(describeTrend(localization, trend)),
      leftUnits > 0 && text.usuallyLeft(format.units(leftUnits)),
    ]
      .filter(Boolean)
      .join(" · ");
  }

  async function save() {
    const planChanges = night.deliveries.flatMap(({ deliveryDate, quantities }) =>
      quantities
        .filter(
          ({ productId }) =>
            deliveryDate === deliveryToConfirm?.deliveryDate || plannedKey({ deliveryDate, productId }) in changes,
        )
        .map((quantity): DataChange => {
          const { productId } = quantity;
          const key = plannedKey({ deliveryDate, productId });
          return {
            target: { kind: "plan", deliveryDate, productId },
            from: valueSeen(key, savedAdjustment(quantity)),
            to:
              deliveryDate === deliveryToConfirm?.deliveryDate
                ? unitsOfCell(deliveryDate, quantity)
                : (changes[key] ?? null),
          };
        }),
    );
    const before = seen.texts[NOTE_FIELD] ?? savedNote;
    const after = adjusted.length > 0 ? typedNote.trim() : "";
    const saved = {
      changes: planChanges,
      planNote: before === after ? undefined : { night: night.productionDate, before, after },
    };
    await bakeryApi.applyChanges({ productionDate: forecast.run.productionDate, ...saved });
    onSaved({ text: text.saved(format.weekdayInSentence(night.productionDate)), ...saved });
  }

  if (!delivery) return null;
  const { deliveryDate, quantities } = delivery;
  const reason = isHoliday(deliveryDate, workDays) ? text.holidayNote : isPayday(deliveryDate) && text.paydayNote;
  const replacing = ordersReplacingOn([deliveryDate], forecast.specialOrders).map(({ customerName }) => customerName);

  return (
    <EditorPanel
      title={text.nightOf(format.fullDate(night.productionDate))}
      description={text.deliveredOn(
        format.list(night.deliveryDates.map((date) => messages.onDay(format.weekdayInSentence(date)))),
      )}
      saveLabel={text.save}
      warning={describeCausedPurchases(localization, purchasesCausedBy(forecast, forecastAfter))}
      savesUnchanged={deliveryToConfirm !== undefined}
      savedValues={savedAdjustments}
      savedTexts={{ [NOTE_FIELD]: savedNote }}
      onSave={save}
    >
      <UnitsTotal
        quantities={nightQuantities}
        previousQuantities={night.deliveries.flatMap(({ quantities }) => quantities)}
        products={products}
      />
      <p role="status" className="pt-3 font-medium text-alert empty:hidden">
        {missingMinutes > 0 && messages.shopFloor.nextNights.doesNotFit(format.duration(missingMinutes))}
      </p>
      {night.deliveries.length > 1 && (
        <div className="pt-3">
          <SegmentedControl
            legend={text.delivery}
            options={night.deliveryDates.map((date) => ({
              value: date,
              label: night.deliveries.length > 2 ? format.weekday(date) : text.forDay(format.weekdayInSentence(date)),
            }))}
            value={deliveryDate}
            onChange={(date) => {
              if (!focusRefusedField(breads.current)) setOpenedDate(date);
            }}
          />
        </div>
      )}
      {reason && <p className="mt-2 font-medium">{reason}</p>}
      {replacing.length > 0 && (
        <p className="mt-2 font-medium">{messages.orderPlanning.usualOrder.leftOut(format.list(replacing))}</p>
      )}
      {adjusted.length > 1 && (
        <Button
          variant="quiet"
          onClick={({ currentTarget }) => {
            goBackToTheAverage();
            focusPanelTitle(currentTarget);
          }}
        >
          <Undo2 aria-hidden="true" className="size-4" />
          {text.allToAverage}
        </Button>
      )}
      <p className="mt-3 text-note text-soft">{text.lastSalesNote(format.weekdayInSentence(deliveryDate))}</p>
      <ul ref={breads} className="mt-2 grid gap-1.5">
        {quantities.map((quantity) => {
          const product = findById(products, quantity.productId);
          const { suggestedUnits } = quantity;
          const key = plannedKey({ deliveryDate, productId: product.id });
          const units = unitsOfCell(deliveryDate, quantity);
          const isEdited = units !== suggestedUnits;
          const plan = (planned: number, isRefused?: boolean) =>
            change(key, valueToSave(quantity, planned), savedAdjustment(quantity), isRefused);
          return (
            <QuantityRow
              key={key}
              name={product.name}
              note={text.average(format.units(suggestedUnits))}
              detail={describeReasons(quantity, deliveryDate)}
              label={text.quantityLabel(product.name, format.weekdayInSentence(deliveryDate))}
              value={units}
              step={product.orderStep}
              maximum={MAX_UNITS}
              isEdited={isEdited}
              onChange={plan}
              action={
                <Button
                  variant="icon"
                  aria-label={text.useAverage(product.name, format.units(suggestedUnits))}
                  onClick={({ currentTarget }) => {
                    plan(suggestedUnits);
                    focusFieldOfRow(currentTarget);
                  }}
                  className={isEdited ? undefined : "invisible"}
                >
                  <Undo2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
                </Button>
              }
            />
          );
        })}
      </ul>
      {adjusted.length > 0 && (
        <div className="mt-4">
          <TextField
            label={messages.orderPlanning.planNote}
            value={typedNote}
            maxLength={MAX_PLAN_NOTE_LENGTH}
            onChange={(typed) => changeText(NOTE_FIELD, typed, savedNote)}
          />
        </div>
      )}
    </EditorPanel>
  );
}

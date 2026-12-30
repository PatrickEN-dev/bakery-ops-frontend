import { useId } from "react";
import { bakeryApi } from "@/api/client";
import { cn } from "@/components/cn";
import { NumberField } from "@/components/number-field";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import type { SavedChange } from "@/components/saved-change-notice";
import { addDays } from "@/domain/calendar";
import type { DataChange } from "@/domain/data-change";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { gramsOf } from "@/domain/production-run";
import { needWithBalance, type Forecast, type IngredientNeed } from "@/domain/purchasing";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";

const LATEST_MOVEMENTS = 4;

type IngredientEditorProps = {
  savedNeed: IngredientNeed;
  forecast: Forecast;
  onSaved: (change: SavedChange) => void;
};

export function IngredientEditor({ savedNeed, forecast, onSaved }: IngredientEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const { changes, change, valueSeen } = usePanel();
  const hintId = useId();
  const { run, stock } = forecast;
  const { ingredient } = savedNeed;
  const { id, name } = ingredient;
  const balanceGrams = gramsOf(stock.balances, id);
  const countedGrams = changes[id] ?? balanceGrams;
  const need = needWithBalance(savedNeed, countedGrams);
  const movements = stock.movements.filter((movement) => "ingredientId" in movement && movement.ingredientId === id);
  const kilograms = (grams: number) => messages.kilograms(format.kilograms(grams));
  const isShort = need.packsToBuy > 0;
  const lastDeliveryDate = addDays(forecast.run.productionDate, PLANNED_DELIVERY_DAYS);
  const lines = [
    { label: text.onTheWay, grams: need.orderedGrams },
    { label: text.period(format.dayAndMonth(lastDeliveryDate)), grams: need.pendingGrams },
    { label: text.reserve, grams: need.minimumGrams },
  ].filter(({ grams }) => grams > 0);

  async function save() {
    const count: DataChange = {
      target: { kind: "stock", ingredientId: id },
      from: valueSeen(id, balanceGrams),
      to: countedGrams,
    };
    await bakeryApi.applyChanges({ productionDate: run.productionDate, changes: [count] });
    onSaved({ text: text.counted(name), changes: [count] });
  }

  return (
    <EditorPanel title={name} saveLabel={text.saveCount} savedValues={{ [id]: balanceGrams }} onSave={save}>
      <div className="makes-room-for-problem flex items-center justify-between gap-4 pb-4">
        <p>
          <span className="font-semibold">{text.inStock}</span>
          <span id={hintId} className="block text-note text-soft">
            {countedGrams === balanceGrams ? text.countHint : messages.previously(format.scaleKilograms(balanceGrams))}
          </span>
        </p>
        <NumberField
          kind="grams"
          label={text.countLabel(name)}
          value={countedGrams}
          maximum={MAX_STOCK_GRAMS}
          isEdited={countedGrams !== balanceGrams}
          descriptionId={hintId}
          onChange={(typed, isRefused) => change(id, typed, balanceGrams, isRefused)}
          className="w-32 shrink-0"
        />
      </div>
      <dl className="divide-y divide-line-soft border-t border-line-soft">
        {lines.map(({ label, grams }) => (
          <div key={label} className="flex min-h-12 items-center justify-between gap-4">
            <dt className="text-soft">{label}</dt>
            <dd className="font-medium">{kilograms(grams)}</dd>
          </div>
        ))}
        <div className={cn("flex min-h-12 items-center justify-between gap-4 font-semibold", isShort && "text-alert")}>
          <dt>{isShort ? text.missing : text.spare}</dt>
          <dd>{kilograms(isShort ? need.missingGrams : need.spareGrams)}</dd>
        </div>
        <div className="flex min-h-12 items-center justify-between gap-4 text-soft">
          <dt>{text.price}</dt>
          <dd className="text-right">
            {text.packAndPrice(describePacks(localization, ingredient, 1), format.price(ingredient.packPriceCents))}
          </dd>
        </div>
      </dl>
      {movements.length > 0 && (
        <>
          <h3 className="mt-6 mb-1 font-semibold">{text.latestMovements}</h3>
          <ul className="divide-y divide-line-soft">
            {movements.slice(0, LATEST_MOVEMENTS).map((movement) => (
              <li key={movement.id} className="flex min-h-13 items-center justify-between gap-4">
                <span>
                  {text.kinds[movement.kind]}
                  <span className="block text-note text-soft">{format.moment(movement.occurredAt)}</span>
                </span>
                {"grams" in movement && kilograms(movement.grams)}
              </li>
            ))}
          </ul>
        </>
      )}
    </EditorPanel>
  );
}

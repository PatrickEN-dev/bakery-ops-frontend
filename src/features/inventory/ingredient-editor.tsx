import { cn } from "cn";
import { useId } from "react";
import { bakeryApi } from "@/api/client";
import { NumberField } from "@/components/number-field";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import type { UndoableChange } from "@/components/undo-notice";
import { gramsOf } from "@/domain/production-run";
import type { IngredientNeed } from "@/domain/purchasing";
import { MAX_STOCK_GRAMS, type Stock } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";

const LATEST_MOVEMENTS = 4;

type IngredientEditorProps = {
  need: IngredientNeed;
  stock: Stock;
  onSaved: (change: UndoableChange) => void;
};

export function IngredientEditor({ need, stock, onSaved }: IngredientEditorProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const { changes, change } = usePanel();
  const hintId = useId();
  const { id, name } = need.ingredient;
  const balanceGrams = gramsOf(stock.balances, id);
  const countedGrams = changes[id] ?? balanceGrams;
  const movements = stock.movements.filter((movement) => "ingredientId" in movement && movement.ingredientId === id);
  const kilograms = (grams: number) => text.kilograms(format.kilograms(grams));
  const isShort = need.packsToBuy > 0;
  const lines = [
    { label: text.onTheWay, grams: need.orderedGrams },
    { label: text.stillToBake, grams: need.pendingGrams },
    { label: text.reserve, grams: need.minimumGrams },
  ].filter(({ grams }) => grams > 0);

  async function save() {
    await bakeryApi.countStock({ counts: [{ ingredientId: id, grams: countedGrams }] });
    onSaved({
      text: text.counted(name),
      undo: () => bakeryApi.countStock({ counts: [{ ingredientId: id, grams: balanceGrams }] }),
    });
  }

  return (
    <EditorPanel title={name} saveLabel={text.saveCount} onSave={save}>
      <div className="flex items-center justify-between gap-4 pb-4">
        <p>
          <span className="font-semibold">{text.inStock}</span>
          <span id={hintId} className="block text-note text-soft">
            {countedGrams === balanceGrams
              ? text.countHint
              : messages.previously(format.scaleKilograms(balanceGrams))}
          </span>
        </p>
        <NumberField
          kind="grams"
          label={text.countLabel(name)}
          value={countedGrams}
          maximum={MAX_STOCK_GRAMS}
          isEdited={countedGrams !== balanceGrams}
          descriptionId={hintId}
          onChange={(typed) => change(id, typed, balanceGrams)}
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
          <dd>{kilograms(isShort ? need.missingGrams : need.projectedGrams - need.minimumGrams)}</dd>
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

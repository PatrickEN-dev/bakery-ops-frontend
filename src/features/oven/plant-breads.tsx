import { NumberField } from "@/components/number-field";
import { usePanel } from "@/components/side-panel/use-panel";
import { MAX_UNITS } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { plantFields, type BakedProduct } from "./plant-draft";

const MAX_MINUTES_IN_THE_OVEN = 240;

type PlantBreadsProps = { saved: BakedProduct[]; draft: BakedProduct[] };

export function PlantBreads({ saved, draft }: PlantBreadsProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.plant;
  const { change } = usePanel();
  const problemOf = (value: number) => (value === 0 ? text.atLeastOne : undefined);
  return (
    <>
      <p aria-hidden="true" className="flex justify-end gap-2 pr-3.25 text-note text-soft">
        <span className="w-20 text-right">{text.units}</span>
        <span className="w-16 text-right">{text.minutes}</span>
      </p>
      <ul className="item-cards mt-1">
        {saved.map(({ product: { id, name }, baking }, index) => {
          const { unitsPerCart, minutes } = draft[index]?.baking ?? baking;
          const isEdited = unitsPerCart !== baking.unitsPerCart || minutes !== baking.minutes;
          return (
            <li key={id} className="makes-room-for-problem flex min-h-15 items-center gap-2 px-3 py-1.5">
              <p className="min-w-0 flex-1">
                {name}
                {isEdited && (
                  <span className="block text-note text-soft">
                    {messages.previously(text.program(format.units(baking.unitsPerCart), baking.minutes))}
                  </span>
                )}
              </p>
              <NumberField
                kind="units"
                label={text.perCart(name)}
                value={unitsPerCart}
                maximum={MAX_UNITS}
                isEdited={unitsPerCart !== baking.unitsPerCart}
                problem={problemOf(unitsPerCart)}
                onChange={(typed, isRefused) => change(plantFields.units(id), typed, baking.unitsPerCart, isRefused)}
                className="w-20 shrink-0"
              />
              <NumberField
                kind="units"
                label={text.minutesIn(name)}
                value={minutes}
                maximum={MAX_MINUTES_IN_THE_OVEN}
                isEdited={minutes !== baking.minutes}
                problem={problemOf(minutes)}
                onChange={(typed, isRefused) => change(plantFields.minutes(id), typed, baking.minutes, isRefused)}
                className="w-16 shrink-0"
              />
            </li>
          );
        })}
      </ul>
    </>
  );
}

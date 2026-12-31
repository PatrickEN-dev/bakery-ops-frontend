import { ChevronDown } from "lucide-react";
import { useRef } from "react";
import { focusRefusedField } from "@/components/move-focus";
import { NumberField } from "@/components/number-field";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Product } from "@/domain/catalog";
import { MAX_OVEN_CELSIUS, type Baking } from "@/domain/plant";
import { MAX_UNITS } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { describeBaking } from "./describe-baking";
import { BREAD_NUMBERS, hasChanged, plantFields, type BakedProduct, type BreadNumber } from "./plant-draft";

const MAX_MINUTES = 240;
const MAXIMUMS: Record<BreadNumber, number> = {
  unitsPerCart: MAX_UNITS,
  minutes: MAX_MINUTES,
  celsius: MAX_OVEN_CELSIUS,
  coolingMinutes: MAX_MINUTES,
};

type PlantBreadsProps = { saved: BakedProduct[]; draft: BakedProduct[] };

export function PlantBreads({ saved, draft }: PlantBreadsProps) {
  return (
    <ul className="item-cards">
      {saved.map(({ product, baking }, index) => (
        <li key={product.id}>
          <BreadProgram product={product} saved={baking} draft={draft[index]?.baking ?? baking} />
        </li>
      ))}
    </ul>
  );
}

type BreadProgramProps = { product: Product; saved: Baking; draft: Baking };

function BreadProgram({ product: { id, name }, saved, draft }: BreadProgramProps) {
  const localization = useLocalization();
  const { messages } = localization;
  const { plant, ovenNight } = messages.shopFloor;
  const text = ovenNight.plant;
  const { change } = usePanel();
  const details = useRef<HTMLDetailsElement>(null);
  const problemOf = (number: BreadNumber) =>
    number !== "coolingMinutes" && draft[number] === 0 ? plant.atLeastOne : undefined;
  return (
    <details ref={details} className="group/bread">
      <summary
        onClick={(event) => {
          if (focusRefusedField(details.current)) event.preventDefault();
        }}
        className="flex min-h-15 items-center justify-between gap-3 rounded-[inherit] px-3.5 py-2 -outline-offset-2"
      >
        <span>
          <span className="block font-medium">{name}</span>
          <span className="block text-note text-soft">{describeBaking(localization, draft)}</span>
          {hasChanged(saved, draft) && (
            <span className="block text-note text-soft">
              {messages.previously(describeBaking(localization, saved))}
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4.5 shrink-0 text-soft transition-transform group-open/bread:rotate-180"
        />
      </summary>
      <div className="makes-room-for-problem grid gap-1.5 px-3.5 pb-3.5">
        {BREAD_NUMBERS.map((number) => (
          <div key={number} className="flex items-center justify-between gap-4">
            <p aria-hidden="true">{text.bread[number]}</p>
            <NumberField
              kind="units"
              label={text.ofBread(name, text.bread[number])}
              value={draft[number]}
              maximum={MAXIMUMS[number]}
              isEdited={draft[number] !== saved[number]}
              problem={problemOf(number)}
              className="w-24 shrink-0"
              onChange={(typed, isRefused) => change(plantFields.ofBread(number, id), typed, saved[number], isRefused)}
            />
          </div>
        ))}
      </div>
    </details>
  );
}

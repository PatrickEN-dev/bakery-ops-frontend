import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useRef } from "react";
import { pastNightsQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { focusRefusedField } from "@/components/move-focus";
import { NumberField } from "@/components/number-field";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Catalog, Product } from "@/domain/catalog";
import { isCoolingClearlyOff, realCoolingMinutes } from "@/domain/cooling-time";
import { MAX_COLD_REST_HOURS, MAX_OVEN_CELSIUS, type Baking } from "@/domain/plant";
import { MAX_UNITS } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { describeBaking } from "./describe-baking";
import { hasChanged, numbersAfterTheCold, plantFields, type BakedProduct, type BreadNumber } from "./plant-draft";

const MAX_MINUTES = 240;
const MAX_STEAM_SECONDS = 600;

const LIMITS: Record<BreadNumber, { least: number; most: number }> = {
  unitsPerCart: { least: 1, most: MAX_UNITS },
  coldRestHours: { least: 0, most: MAX_COLD_REST_HOURS },
  warmUpMinutes: { least: 0, most: MAX_MINUTES },
  minutes: { least: 1, most: MAX_MINUTES },
  celsius: { least: 1, most: MAX_OVEN_CELSIUS },
  steamSeconds: { least: 0, most: MAX_STEAM_SECONDS },
  coolingMinutes: { least: 0, most: MAX_MINUTES },
};

type PlantBreadsProps = { saved: BakedProduct[]; draft: BakedProduct[]; catalog: Catalog };

export function PlantBreads({ saved, draft, catalog }: PlantBreadsProps) {
  const { data: pastNights = [] } = useQuery(pastNightsQuery);
  const realMinutes = realCoolingMinutes(pastNights, catalog);
  return (
    <ul className="item-cards">
      {saved.map(({ product, baking }, index) => (
        <li key={product.id}>
          <BreadProgram
            product={product}
            saved={baking}
            draft={draft[index]?.baking ?? baking}
            realCooling={realMinutes.get(product.id) ?? null}
          />
        </li>
      ))}
    </ul>
  );
}

type BreadProgramProps = { product: Product; saved: Baking; draft: Baking; realCooling: number | null };

function BreadProgram({ product: { id, name }, saved, draft, realCooling }: BreadProgramProps) {
  const localization = useLocalization();
  const { messages } = localization;
  const text = messages.plantCare;
  const { change } = usePanel();
  const details = useRef<HTMLDetailsElement>(null);
  const coolingRow = useRef<HTMLDivElement>(null);
  const restField = plantFields.ofBread("restsInTheCold", id);

  const write = (number: BreadNumber, typed: number, isRefused?: boolean) =>
    change(plantFields.ofBread(number, id), typed, saved[number], isRefused);

  function numberRow(number: BreadNumber) {
    const { least, most } = LIMITS[number];
    return (
      <div
        key={number}
        ref={number === "coolingMinutes" ? coolingRow : undefined}
        className="flex items-center justify-between gap-4"
      >
        <RowName {...text.bread[number]} isHidden />
        <NumberField
          kind="units"
          label={text.ofBread(name, text.bread[number].name)}
          value={draft[number]}
          maximum={most}
          isEdited={draft[number] !== saved[number]}
          problem={draft[number] < least ? messages.shopFloor.plant.atLeastOne : undefined}
          className="w-24 shrink-0"
          onChange={(typed, isRefused) => write(number, typed, isRefused)}
        />
      </div>
    );
  }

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
      <div className="makes-room-for-problem grid gap-2.5 px-3.5 pb-3.5">
        {numberRow("unitsPerCart")}
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
          <RowName {...text.restsInTheCold} />
          <input
            type="checkbox"
            checked={draft.restsInTheCold}
            onChange={({ currentTarget }) =>
              change(restField, Number(currentTarget.checked), Number(saved.restsInTheCold))
            }
            className="mr-1 size-4.5 shrink-0 accent-accent"
          />
        </label>
        {numbersAfterTheCold(draft).map(numberRow)}
        {realCooling !== null && isCoolingClearlyOff(draft.coolingMinutes, realCooling) && (
          <p className="flex flex-wrap items-center gap-x-4 text-note text-soft">
            {text.realCooling.took(realCooling)}
            <Button
              variant="quiet"
              onClick={() => {
                write("coolingMinutes", realCooling);
                coolingRow.current?.querySelector("input")?.focus();
              }}
            >
              {text.realCooling.use(realCooling)}
            </Button>
          </p>
        )}
      </div>
    </details>
  );
}

function RowName({ name, note, isHidden }: { name: string; note: string; isHidden?: boolean }) {
  return (
    <span aria-hidden={isHidden} className="min-w-0">
      <span className="block">{name}</span>
      <span className="block text-note text-soft">{note}</span>
    </span>
  );
}

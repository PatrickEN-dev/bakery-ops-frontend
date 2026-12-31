import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { MAX_CELSIUS } from "@/domain/night-floor";
import { MAX_MIXER_GRAMS, MINUTES_PER_HOUR, SMALLEST_MIXER_GRAMS, type Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { NUMBERS_OF_SECTION, type NumbersSection, type PlantNumber } from "./plant-draft";

const MAX_RACKS = 999;
const MAX_PER_HOUR = 100_000;
const MAX_MINUTES = 12 * MINUTES_PER_HOUR;

const LIMITS: Record<PlantNumber, { least: number; most: number }> = {
  ovens: { least: 1, most: 20 },
  changeMinutes: { least: 0, most: MAX_MINUTES },
  heatingMinutes: { least: 0, most: MAX_MINUTES },
  mixerGrams: { least: SMALLEST_MIXER_GRAMS, most: MAX_MIXER_GRAMS },
  mixingMinutes: { least: 0, most: MAX_MINUTES },
  mixerFriction: { least: 0, most: MAX_CELSIUS },
  shapedPerHour: { least: 1, most: MAX_PER_HOUR },
  carts: { least: 1, most: MAX_RACKS },
  coldRoomCarts: { least: 1, most: MAX_RACKS },
  coolingRacks: { least: 1, most: MAX_RACKS },
  packingMinutes: { least: 0, most: MAX_MINUTES },
  packedPerHour: { least: 1, most: MAX_PER_HOUR },
  loadingMinutes: { least: 0, most: MAX_MINUTES },
};

type PlantNumbersProps = {
  section: NumbersSection;
  saved: Plant;
  draft: Plant;
  tonight: Partial<Record<PlantNumber, string>>;
};

export function PlantNumbers({ section, saved, draft, tonight }: PlantNumbersProps) {
  const { messages, format } = useLocalization();
  const { change } = usePanel();
  return NUMBERS_OF_SECTION[section].map((number) => {
    const { name, note } = messages.plantCare.numbers[number];
    const { least, most } = LIMITS[number];
    const isWeight = number === "mixerGrams";
    return (
      <NumberRow
        key={number}
        name={name}
        label={name}
        note={note}
        hint={tonight[number]}
        kind={isWeight ? "recipeGrams" : "units"}
        value={draft[number]}
        maximum={most}
        savedValue={saved[number]}
        savedText={isWeight ? format.recipeKilograms(saved[number]) : format.units(saved[number])}
        problem={draft[number] < least ? messages.shopFloor.plant.atLeastOne : undefined}
        onChange={(typed, isRefused) => change(number, typed, saved[number], isRefused)}
      />
    );
  });
}

import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { clockOf } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";

type PlantTimeProps = { field: string; label: string; saved: number; hint?: string; problem?: string };

export function PlantTime({ field, label, saved, hint, problem }: PlantTimeProps) {
  const { messages } = useLocalization();
  const { texts, changeText } = usePanel();
  const savedClock = clockOf(saved);
  const typed = texts[field] ?? savedClock;
  return (
    <TextField
      type="time"
      label={label}
      hint={hint}
      value={typed}
      isEdited={typed !== savedClock}
      problem={typed === "" ? messages.shopFloor.plant.noTime : problem}
      onChange={(clock) => changeText(field, clock, savedClock)}
    />
  );
}

import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { clockOfDeparture, leavingAt } from "@/domain/departure";
import { MAX_PERSON_NAME_LENGTH, type Departure } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";
import type { DepartureLog } from "./route-departure";

type DepartureEditorProps = {
  title: string;
  departure: Departure;
  log: Pick<DepartureLog, "productionDate" | "onChanged">;
};

export function DepartureEditor({ title, departure, log: { productionDate, onChanged } }: DepartureEditorProps) {
  const { messages } = useLocalization();
  const { nightRecords, plant } = messages.shopFloor;
  const text = nightRecords.departure;
  const { texts, changeText, finish } = usePanel();
  const savedClock = clockOfDeparture(departure);
  const driver = texts.driver ?? departure.driver;
  const clock = texts.clock ?? savedClock;

  async function store(after: Departure | null) {
    await bakeryApi.saveDeparture({ productionDate, before: departure, after });
    onChanged({ before: departure, after });
  }

  const remove = useMutation({ mutationFn: () => store(null), onSuccess: finish });

  return (
    <EditorPanel
      title={title}
      saveLabel={text.save}
      onSave={() => store({ ...leavingAt(departure, clock), driver: driver.trim() })}
    >
      <div className="grid gap-4">
        <TextField
          label={text.driver}
          value={driver}
          maxLength={MAX_PERSON_NAME_LENGTH}
          isEdited={driver !== departure.driver}
          onChange={(typed) => changeText("driver", typed, departure.driver)}
        />
        <TextField
          type="time"
          label={text.leftAt}
          value={clock}
          isEdited={clock !== savedClock}
          problem={clock === "" ? plant.noTime : undefined}
          onChange={(typed) => changeText("clock", typed, savedClock)}
        />
      </div>
      <div className="mt-4 border-t border-line-soft pt-2">
        <RemoveButton label={text.remove} isRemoving={remove.isPending} onRemove={remove.mutate} />
      </div>
    </EditorPanel>
  );
}

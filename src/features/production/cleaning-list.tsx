import { useMutation } from "@tanstack/react-query";
import type { RecordCleaning } from "@/api/bakery-api";
import { bakeryApi } from "@/api/client";
import type { IsoDate } from "@/domain/calendar";
import { CLEANING_AREAS, type Cleaning } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";

type CleaningListProps = { productionDate: IsoDate; cleaning: Cleaning[] };

export function CleaningList({ productionDate, cleaning }: CleaningListProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.nightRecords.cleaning;
  const record = useMutation({ mutationFn: (command: RecordCleaning) => bakeryApi.recordCleaning(command) });
  return (
    <ul className="item-cards">
      {CLEANING_AREAS.map((area) => {
        const done = cleaning.find((entry) => entry.area === area);
        const isBeingSaved = record.isPending && record.variables.area === area;
        const isDone = isBeingSaved ? record.variables.isDone : done !== undefined;
        return (
          <li key={area}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3.5">
              <input
                type="checkbox"
                checked={isDone}
                onChange={() => record.mutate({ productionDate, area, isDone: !isDone })}
                className="size-4.5 shrink-0 accent-accent"
              />
              <span className="flex-1">{text.areas[area]}</span>
              {done && <span className="text-note text-soft">{text.doneAt(format.timeOf(done.at))}</span>}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

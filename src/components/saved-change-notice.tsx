import { useSuspenseQuery } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { planNotesQuery } from "@/api/queries";
import { useCurrentData } from "@/api/use-current-data";
import { undoOf, type DataChange } from "@/domain/data-change";
import { noteOf, type PlanNoteChange } from "@/domain/planning";
import { UndoNotice } from "./undo-notice";

export type SavedChange = { text: string; changes: DataChange[]; planNote?: PlanNoteChange };

type SavedChangeNoticeProps = { change: SavedChange | null; isReplaced?: boolean; onUndone: () => void };

export function SavedChangeNotice({ change, isReplaced, onUndone }: SavedChangeNoticeProps) {
  const current = useCurrentData();
  const { data: planNotes } = useSuspenseQuery(planNotesQuery);
  const { changes, keptCount, lockedCount } = undoOf(change?.changes ?? [], current);
  const note = change?.planNote;
  const isNoteKept = note === undefined || noteOf(planNotes, note.night) === note.after;
  const planNote = note && { night: note.night, before: note.after, after: note.before };
  return (
    <UndoNotice
      text={change && keptCount + lockedCount === 0 && isNoteKept ? change.text : null}
      isReplaced={isReplaced}
      onUndo={() => bakeryApi.applyChanges({ productionDate: current.run.productionDate, changes, planNote })}
      onUndone={onUndone}
    />
  );
}

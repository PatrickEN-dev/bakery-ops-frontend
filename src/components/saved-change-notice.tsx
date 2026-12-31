import { bakeryApi } from "@/api/client";
import { useCurrentData } from "@/api/use-current-data";
import { undoOf, type DataChange } from "@/domain/data-change";
import { UndoNotice } from "./undo-notice";

export type SavedChange = { text: string; changes: DataChange[] };

type SavedChangeNoticeProps = { change: SavedChange | null; onUndone: () => void };

export function SavedChangeNotice({ change, onUndone }: SavedChangeNoticeProps) {
  const current = useCurrentData();
  const { changes, keptCount, lockedCount } = undoOf(change?.changes ?? [], current);
  return (
    <UndoNotice
      text={change && keptCount + lockedCount === 0 ? change.text : null}
      onUndo={() => bakeryApi.applyChanges({ productionDate: current.run.productionDate, changes })}
      onUndone={onUndone}
    />
  );
}

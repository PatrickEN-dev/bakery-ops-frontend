import { bakeryApi } from "@/api/client";
import { useCurrentData } from "@/api/use-current-data";
import { undoOf, type DataChange } from "@/domain/data-change";
import { UndoNotice } from "./undo-notice";

export type SavedChange = { text: string; changes: DataChange[] };

type SavedChangeNoticeProps = { change: SavedChange | null; isReplaced?: boolean; onUndone: () => void };

export function SavedChangeNotice({ change, isReplaced, onUndone }: SavedChangeNoticeProps) {
  const current = useCurrentData();
  const { changes, keptCount } = undoOf(change?.changes ?? [], current);
  return (
    <UndoNotice
      text={change && keptCount === 0 ? change.text : null}
      isReplaced={isReplaced}
      onUndo={() => bakeryApi.applyChanges({ productionDate: current.run.productionDate, changes })}
      onUndone={onUndone}
    />
  );
}

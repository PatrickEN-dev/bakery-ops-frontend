import { useSuspenseQueries } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { catalogQuery, nightFloorQuery } from "@/api/queries";
import type { BreadLoss } from "@/domain/night-floor";
import { describeLoss } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";
import { UndoNotice } from "./undo-notice";

export type BreadLossChange = { before: BreadLoss | null; after: BreadLoss | null };

type BreadLossNoticeProps = { change: BreadLossChange | null; onUndone: () => void };

export function BreadLossNotice({ change, onUndone }: BreadLossNoticeProps) {
  const localization = useLocalization();
  const text = localization.messages.shopFloor.loss;
  const [{ data: catalog }, { data: floor }] = useSuspenseQueries({
    queries: [catalogQuery(localization.language), nightFloorQuery],
  });

  function describeChange(): string | null {
    const changed = change?.after ?? change?.before;
    if (!change || !changed) return null;
    const stored = floor.losses.find(({ id }) => id === changed.id) ?? null;
    if (JSON.stringify(stored) !== JSON.stringify(change.after)) return null;
    const loss = describeLoss(localization, changed.cause, [changed], catalog.products);
    return change.after ? text.saved(loss) : text.removed(loss);
  }

  async function undo() {
    if (!change) return;
    const { before, after } = change;
    await bakeryApi.saveBreadLoss({ productionDate: floor.productionDate, before: after, after: before });
  }

  return <UndoNotice text={describeChange()} onUndo={undo} onUndone={onUndone} />;
}

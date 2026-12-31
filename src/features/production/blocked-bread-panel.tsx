import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { ChoiceRows } from "@/components/choice-rows";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import type { BlockedBread } from "@/domain/blocked-bread";
import { findById, type Product } from "@/domain/catalog";
import { HELD_OUTCOMES, type HeldOutcome } from "@/domain/night-floor";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import type { Notice } from "@/components/notice";

type BlockedBreadPanelProps = {
  bread: BlockedBread;
  products: Product[];
  isBeingCounted: boolean;
  onDecided: (notice: Notice) => void;
};

export function BlockedBreadPanel({ bread, products, isBeingCounted, onDecided }: BlockedBreadPanelProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const { nightRecords, oven } = messages.shopFloor;
  const text = nightRecords.blocked;
  const { productionDate, loss, lot, otherCartNumbers } = bread;
  const { texts, changeText } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const chosen = HELD_OUTCOMES.find((outcome) => outcome === texts.outcome) ?? null;

  async function correctTheCount(outcome: HeldOutcome): Promise<Notice["undo"]> {
    const after = outcome === "released" ? null : { ...loss, destination: "discard" as const };
    await bakeryApi.saveBreadLoss({ productionDate, before: loss, after });
    return () => bakeryApi.saveBreadLoss({ productionDate, before: after, after: loss });
  }

  async function writeTheDecision(outcome: HeldOutcome): Promise<Notice["undo"]> {
    const lossId = loss.id;
    await bakeryApi.decideHeldBread({ productionDate, lossId, before: null, after: outcome });
    return () => bakeryApi.decideHeldBread({ productionDate, lossId, before: outcome, after: null });
  }

  async function save() {
    if (!chosen) return;
    const undo = await (isBeingCounted ? correctTheCount(chosen) : writeTheDecision(chosen));
    onDecided({ text: text.saved(lot, text.outcomes[chosen]), undo });
  }

  return (
    <EditorPanel
      title={oven.lot(lot)}
      description={text.ofNight(
        findById(products, loss.productId).name,
        describeQuantities(localization, [loss], products),
        format.dateInSentence(productionDate),
      )}
      saveLabel={text.save}
      onSubmit={() => setShowsProblem(true)}
      onSave={save}
    >
      <ChoiceRows
        label={text.question}
        options={HELD_OUTCOMES.map((value) => ({ value, label: text.outcomes[value] }))}
        value={chosen}
        problem={showsProblem && !chosen ? text.noOutcome : undefined}
        onChange={(outcome) => changeText("outcome", outcome, "")}
      />
      <p className="mt-3 text-soft">{isBeingCounted ? text.backToTheCount : text.sameNumbers}</p>
      {otherCartNumbers.length > 0 && (
        <p className="mt-4 text-pretty">
          {text.alsoLookAt(otherCartNumbers.length, format.list(otherCartNumbers.map(format.units)))}
        </p>
      )}
    </EditorPanel>
  );
}

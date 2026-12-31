import { useEffect, useId, useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { NumberField } from "@/components/number-field";
import { QuestionDialog } from "@/components/question-dialog";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import { isColdEnough, MAX_CELSIUS } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";
import type { Notice } from "@/components/notice";

type ColdRoomPanelProps = { productionDate: IsoDate; readings: number; onSaved: (notice: Notice) => void };

export function ColdRoomPanel({ productionDate, readings, onSaved }: ColdRoomPanelProps) {
  const { messages, format } = useLocalization();
  const { oven, ovenNight } = messages.shopFloor;
  const text = ovenNight.coldRoom;
  const { changes, change } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const rangeId = useId();
  const measure = useRef<HTMLDivElement>(null);
  const typed = changes.celsius ?? null;

  useEffect(() => measure.current?.querySelector("input")?.focus(), []);

  async function record() {
    if (typed === null) return;
    await bakeryApi.recordColdRoom({ productionDate, celsius: typed });
    onSaved({
      text: text.saved,
      undo: () => bakeryApi.undoColdRoom({ productionDate, readings: readings + 1 }),
    });
  }

  return (
    <EditorPanel
      title={text.title}
      saveLabel={text.save}
      question={
        typed === null || isColdEnough(typed)
          ? undefined
          : (answers) => (
              <QuestionDialog
                title={text.refused(format.celsius(typed))}
                description={text.advice}
                onCancel={answers.goBack}
              >
                <Button onClick={() => answers.save(record)}>{text.keep(format.celsius(typed))}</Button>
                <Button variant="secondary" onClick={answers.goBack}>
                  {oven.fixNumber}
                </Button>
              </QuestionDialog>
            )
      }
      onSubmit={() => setShowsProblem(true)}
      onSave={record}
    >
      <div ref={measure} className="makes-room-for-problem flex items-center justify-between gap-4 pt-1">
        <p id={rangeId} className="text-balance">
          {text.label}
          <span className="block font-semibold">{text.range}</span>
        </p>
        <NumberField
          kind="units"
          label={text.label}
          value={typed ?? 0}
          maximum={MAX_CELSIUS}
          problem={showsProblem && typed === null ? oven.noReading : undefined}
          descriptionId={rangeId}
          onChange={(celsius, isRefused) => change("celsius", celsius, null, isRefused)}
          className="w-28 shrink-0 [&_input]:text-total"
        />
      </div>
    </EditorPanel>
  );
}

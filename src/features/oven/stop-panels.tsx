import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { ChoiceRows } from "@/components/choice-rows";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import { MAX_STOP_MINUTES, STOP_CAUSES, type OvenStop } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";
import type { Notice } from "@/components/notice";

const MILLISECONDS_PER_MINUTE = 60_000;

type NewStopProps = { productionDate: IsoDate; onChanged: (notice: Notice) => void };

export function NewStop({ productionDate, onChanged }: NewStopProps) {
  const text = useLocalization().messages.shopFloor.stop;
  const { texts, changeText } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const chosen = STOP_CAUSES.find((cause) => cause === texts.cause) ?? null;

  async function save() {
    if (!chosen) return;
    const after = { id: crypto.randomUUID(), cause: chosen, startedAt: new Date().toISOString(), minutes: null };
    await bakeryApi.saveOvenStop({ productionDate, before: null, after });
    onChanged({
      text: text.saved,
      undo: () => bakeryApi.saveOvenStop({ productionDate, before: after, after: null }),
    });
  }

  return (
    <EditorPanel title={text.report} saveLabel={text.save} onSubmit={() => setShowsProblem(true)} onSave={save}>
      <ChoiceRows
        label={text.title}
        options={STOP_CAUSES.map((cause) => ({ value: cause, label: text.causes[cause] }))}
        value={chosen}
        problem={showsProblem && !chosen ? text.noCause : undefined}
        onChange={(cause) => changeText("cause", cause, "")}
      />
    </EditorPanel>
  );
}

type StopEditorProps = NewStopProps & { stop: OvenStop };

export function StopEditor({ stop, productionDate, onChanged }: StopEditorProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.stop;
  const { changes, change, finish } = usePanel();
  const [minutesUntilNow] = useState(() => minutesSince(stop.startedAt));
  const suggested = stop.minutes ?? minutesUntilNow;
  const minutes = changes.minutes ?? suggested;

  async function store(after: OvenStop | null) {
    await bakeryApi.saveOvenStop({ productionDate, before: stop, after });
    onChanged({
      text: after ? text.saved : text.removed,
      undo: () => bakeryApi.saveOvenStop({ productionDate, before: after, after: stop }),
    });
  }

  const remove = useMutation({ mutationFn: () => store(null), onSuccess: finish });

  return (
    <EditorPanel
      title={stop.minutes === null ? text.back : text.causes[stop.cause]}
      description={stop.minutes === null ? text.stoppedSince(format.timeOf(stop.startedAt)) : undefined}
      saveLabel={text.saveBack}
      savesUnchanged={stop.minutes === null}
      onSave={() => store({ ...stop, minutes })}
    >
      <NumberRow
        kind="units"
        name={text.minutes}
        label={text.minutes}
        value={minutes}
        maximum={MAX_STOP_MINUTES}
        onChange={(typed, isRefused) => change("minutes", typed, suggested, isRefused)}
      />
      <div className="border-t border-line-soft pt-2">
        <RemoveButton label={text.remove} isRemoving={remove.isPending} onRemove={remove.mutate} />
      </div>
    </EditorPanel>
  );
}

function minutesSince(isoTimestamp: string): number {
  const minutes = Math.round((Date.now() - Date.parse(isoTimestamp)) / MILLISECONDS_PER_MINUTE);
  return Math.min(MAX_STOP_MINUTES, Math.max(1, minutes));
}

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { ChoiceRows } from "@/components/choice-rows";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import { causesOfStop, MAX_STOP_MINUTES, type NightFloor, type NightStop } from "@/domain/night-floor";
import type { Plant } from "@/domain/plant";
import { placesStillWorking, type StopPlace } from "@/domain/stop-places";
import { useLocalization } from "@/i18n/localization-provider";
import type { Notice } from "@/components/notice";
import { describeStopPlace, describeStopReason } from "./describe-stop";

const MILLISECONDS_PER_MINUTE = 60_000;

const keyOf = ({ area, oven }: StopPlace) => `${area}-${oven ?? "all"}`;

type NewStopProps = { floor: NightFloor; plant: Plant; onChanged: (notice: Notice) => void };

export function NewStop({ floor, plant, onChanged }: NewStopProps) {
  const localization = useLocalization();
  const { messages } = localization;
  const { shopFloor, ovenFloor } = messages;
  const { texts, changeText } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const { productionDate } = floor;
  const places = placesStillWorking(plant, floor);
  const place = places.find((one) => keyOf(one) === texts.place) ?? null;
  const causes = place ? causesOfStop(place.area) : [];
  const chosen = causes.find((cause) => cause === texts.cause) ?? null;

  async function save() {
    if (!place || !chosen) return;
    const startedAt = new Date().toISOString();
    const after: NightStop = { id: crypto.randomUUID(), ...place, cause: chosen, startedAt, minutes: null };
    await bakeryApi.saveStop({ productionDate, before: null, after });
    onChanged({
      text: shopFloor.stop.saved,
      undo: () => bakeryApi.saveStop({ productionDate, before: after, after: null }),
    });
  }

  return (
    <EditorPanel
      title={shopFloor.stop.report}
      saveLabel={shopFloor.stop.save}
      onSubmit={() => setShowsProblem(true)}
      onSave={save}
    >
      <ChoiceRows
        label={shopFloor.stop.title}
        isCompact
        options={places.map((one) => ({ value: keyOf(one), label: describeStopPlace(localization, one, plant) }))}
        value={place && keyOf(place)}
        problem={showsProblem && !place ? ovenFloor.stop.noPlace : undefined}
        onChange={(key) => {
          changeText("place", key, "");
          setShowsProblem(false);
        }}
      />
      {place && (
        <div className="mt-5">
          <ChoiceRows
            label={ovenFloor.stop.why}
            options={causes.map((cause) => ({ value: cause, label: shopFloor.stop.causes[cause] }))}
            value={chosen}
            problem={showsProblem && !chosen ? shopFloor.stop.noCause : undefined}
            onChange={(cause) => changeText("cause", cause, "")}
          />
        </div>
      )}
    </EditorPanel>
  );
}

type StopEditorProps = { stop: NightStop } & Omit<NewStopProps, "floor"> & Pick<NightFloor, "productionDate">;

export function StopEditor({ stop, plant, productionDate, onChanged }: StopEditorProps) {
  const localization = useLocalization();
  const { shopFloor, ovenFloor } = localization.messages;
  const text = shopFloor.stop;
  const { changes, change, finish } = usePanel();
  const [minutesUntilNow] = useState(() => minutesSince(stop.startedAt));
  const isOpen = stop.minutes === null;
  const suggested = stop.minutes ?? minutesUntilNow;
  const minutes = changes.minutes ?? suggested;

  async function store(after: NightStop | null) {
    await bakeryApi.saveStop({ productionDate, before: stop, after });
    onChanged({
      text: after ? text.saved : text.removed,
      undo: () => bakeryApi.saveStop({ productionDate, before: after, after: stop }),
    });
  }

  const remove = useMutation({ mutationFn: () => store(null), onSuccess: finish });

  return (
    <EditorPanel
      title={describeStopPlace(localization, stop, plant)}
      description={describeStopReason(localization, stop)}
      saveLabel={isOpen ? ovenFloor.stop.isBack : text.saveBack}
      savesUnchanged={isOpen}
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

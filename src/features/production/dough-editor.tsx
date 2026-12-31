import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import type { Notice } from "@/components/notice";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import { rememberSigner } from "@/components/signer";
import { TextField } from "@/components/text-field";
import { bakeryClockOf, type IsoDate } from "@/domain/calendar";
import type { Product } from "@/domain/catalog";
import { MAX_PIECE_GRAMS, minutesNear } from "@/domain/dough";
import type { PlannedDough } from "@/domain/dough-plan";
import { MAX_CELSIUS, MAX_PERSON_NAME_LENGTH, type DoughRecord } from "@/domain/night-floor";
import { momentOfNight } from "@/domain/past-night";
import { useLocalization } from "@/i18n/localization-provider";
import { describePlannedDough } from "./describe-dough";
import { panelItems } from "./panel-items";
import { SignerSuggestion } from "./signer-suggestion";

const NOT_MEASURED = 0;

type DoughEditorProps = {
  product: Product;
  dough: PlannedDough;
  record: DoughRecord | null;
  pieceWeight: string;
  productionDate: IsoDate;
  onSaved: (notice: Notice) => void;
};

export function DoughEditor({ product, dough, record, pieceWeight, productionDate, onSaved }: DoughEditorProps) {
  const localization = useLocalization();
  const { messages } = localization;
  const { shopFloor } = messages;
  const { label, range } = shopFloor.oven.steps.dough;
  const text = messages.doughRoom.doughs;
  const { changes, texts, change, changeText, finishAndOpen } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const measure = useRef<HTMLDivElement>(null);
  const { productId, number, count } = dough;
  const listOfDoughs = panelItems.dough(product);
  const savedCelsius = record?.celsius ?? NOT_MEASURED;
  const savedPieceGrams = record?.pieceGrams ?? NOT_MEASURED;
  const savedSigner = record?.by ?? "";
  const savedClock = record ? bakeryClockOf(new Date(record.at)) : "";
  const celsius = changes.celsius ?? savedCelsius;
  const pieceGrams = changes.pieceGrams ?? savedPieceGrams;
  const signer = texts.signer ?? savedSigner;
  const clock = texts.clock ?? savedClock;
  const { name, fills } = describePlannedDough(localization, dough);

  useEffect(() => measure.current?.querySelector("input")?.focus(), []);

  async function store(after: DoughRecord | null) {
    await bakeryApi.saveDough({ productionDate, before: record, after });
    onSaved({
      text: after ? text.saved(number, count) : text.removed,
      undo: () => bakeryApi.saveDough({ productionDate, before: after, after: record }),
    });
  }

  function momentReady(): string {
    if (!record) return new Date().toISOString();
    const minutes = clock === savedClock ? null : minutesNear(dough.startsAt, clock);
    return minutes === null ? record.at : momentOfNight(productionDate, minutes);
  }

  async function save() {
    await store({
      productId,
      number,
      celsius,
      pieceGrams: pieceGrams === NOT_MEASURED ? null : pieceGrams,
      by: signer.trim(),
      at: momentReady(),
    });
    rememberSigner(signer);
    return { opens: listOfDoughs };
  }

  const remove = useMutation({ mutationFn: () => store(null), onSuccess: () => finishAndOpen(listOfDoughs) });

  return (
    <EditorPanel
      title={shopFloor.dough.open(product.name)}
      description={`${name}, ${fills}`}
      saveLabel={text.save}
      onSubmit={() => setShowsProblem(true)}
      onSave={save}
    >
      <div ref={measure} className="grid gap-4">
        <NumberRow
          kind="celsius"
          name={label}
          label={label}
          note={range}
          value={celsius}
          maximum={MAX_CELSIUS}
          savedValue={record?.celsius}
          problem={showsProblem && celsius === NOT_MEASURED ? shopFloor.oven.noReading : undefined}
          onChange={(typed, isRefused) => change("celsius", typed, savedCelsius, isRefused)}
        />
        <NumberRow
          kind="units"
          name={text.pieceWeight}
          label={text.pieceWeight}
          note={text.optional(pieceWeight)}
          value={pieceGrams}
          maximum={MAX_PIECE_GRAMS}
          savedValue={record ? savedPieceGrams : undefined}
          onChange={(typed, isRefused) => change("pieceGrams", typed, savedPieceGrams, isRefused)}
        />
        <div tabIndex={-1} className="outline-none">
          <TextField
            label={text.who}
            value={signer}
            maxLength={MAX_PERSON_NAME_LENGTH}
            hint={signer === "" ? shopFloor.nightRecords.signature.optional : undefined}
            isEdited={record !== null && signer !== savedSigner}
            onChange={(typed) => changeText("signer", typed, savedSigner)}
          />
          <SignerSuggestion signer={signer} onTake={(taken) => changeText("signer", taken, savedSigner)} />
        </div>
        {record && (
          <TextField
            type="time"
            label={text.readyAt}
            value={clock}
            isEdited={clock !== savedClock}
            problem={clock === "" ? shopFloor.plant.noTime : undefined}
            onChange={(typed) => changeText("clock", typed, savedClock)}
          />
        )}
      </div>
      {record && (
        <div className="mt-4 border-t border-line-soft pt-2">
          <RemoveButton label={text.remove} isRemoving={remove.isPending} onRemove={remove.mutate} />
        </div>
      )}
    </EditorPanel>
  );
}

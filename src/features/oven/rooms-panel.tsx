import { useEffect, useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import type { Notice } from "@/components/notice";
import { QuestionDialog } from "@/components/question-dialog";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { isRoomRight, MAX_CELSIUS, ROOMS, type NightFloor, type Room } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";
import { RoomReadings } from "./room-readings";

const UNTOUCHED: Record<Room, number | null> = { "cold-room": null, proofing: 0 };

type RoomsPanelProps = { floor: NightFloor; onSaved: (notice: Notice) => void };

export function RoomsPanel({ floor: { productionDate, rooms }, onSaved }: RoomsPanelProps) {
  const { messages, format } = useLocalization();
  const text = messages.ovenFloor.rooms;
  const { oven } = messages.shopFloor;
  const { changes, change } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const fields = useRef<HTMLDivElement>(null);
  const typed = ROOMS.flatMap((room) => {
    const celsius = changes[room] ?? null;
    return celsius === null ? [] : [{ room, celsius }];
  });
  const wrong = typed.filter((reading) => !isRoomRight(reading));

  useEffect(() => fields.current?.querySelector("input")?.focus(), []);

  async function record() {
    await bakeryApi.recordRooms({ productionDate, readings: typed });
    const count = typed.length;
    onSaved({
      text: text.saved,
      undo: () => bakeryApi.undoRooms({ productionDate, count, readings: rooms.length + count }),
    });
  }

  return (
    <EditorPanel
      title={text.title}
      saveLabel={text.save}
      question={
        wrong.length === 0
          ? undefined
          : (answers) => (
              <QuestionDialog
                title={text.question(
                  format.list(
                    wrong.map(({ room, celsius }) => text.measured(text.names[room], format.celsius(celsius))),
                  ),
                )}
                description={text.advice}
                onCancel={answers.goBack}
              >
                <Button onClick={() => answers.save(record)}>{text.keep}</Button>
                <Button variant="secondary" onClick={answers.goBack}>
                  {oven.fixNumber}
                </Button>
              </QuestionDialog>
            )
      }
      onSubmit={() => setShowsProblem(true)}
      onSave={record}
    >
      <div ref={fields} className="grid gap-1.5">
        {ROOMS.map((room) => (
          <NumberRow
            key={room}
            kind="celsius"
            name={text.names[room]}
            label={text.fields[room]}
            note={text.ranges[room]}
            value={changes[room] ?? 0}
            maximum={MAX_CELSIUS}
            problem={showsProblem && typed.length === 0 && room === "cold-room" ? oven.noReading : undefined}
            onChange={(celsius, isRefused) => change(room, celsius, UNTOUCHED[room], isRefused)}
          />
        ))}
      </div>
      {ROOMS.map((room) => (
        <RoomReadings key={room} room={room} readings={rooms.filter((reading) => reading.room === room)} />
      ))}
    </EditorPanel>
  );
}

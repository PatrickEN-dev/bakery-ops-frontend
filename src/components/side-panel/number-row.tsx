import { useId, type ComponentProps } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { NumberField } from "../number-field";

type NumberRowProps = Pick<
  ComponentProps<typeof NumberField>,
  "kind" | "label" | "value" | "maximum" | "problem" | "onChange"
> & {
  name: string;
  note?: string;
  hint?: string;
  savedValue?: number;
  savedText?: string;
};

export function NumberRow({ name, note, hint, savedValue, savedText, ...field }: NumberRowProps) {
  const { messages } = useLocalization();
  const noteId = useId();
  const isEdited = savedValue !== undefined && field.value !== savedValue;
  return (
    <div className="item-card makes-room-for-problem flex items-start justify-between gap-4 px-3.5 py-2">
      <p className="flex min-h-11 flex-col justify-center text-balance">
        <span className="font-medium">{name}</span>
        {note && (
          <span id={noteId} className="block text-note text-soft">
            {note}
          </span>
        )}
      </p>
      <div className="w-32 shrink-0">
        <NumberField {...field} isEdited={isEdited} descriptionId={note ? noteId : undefined} />
        <p className="mt-1 text-right text-note text-soft empty:hidden">
          {hint}
          {isEdited && savedText && <span className="block">{messages.previously(savedText)}</span>}
        </p>
      </div>
    </div>
  );
}

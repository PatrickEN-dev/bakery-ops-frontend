import { Undo2 } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/button";
import { focusFieldOfRow } from "@/components/move-focus";
import { NumberField } from "@/components/number-field";
import { useLocalization } from "@/i18n/localization-provider";

export type CountRowProps = {
  id: string;
  kind: "units" | "grams";
  name: string;
  label: string;
  value: number;
  expected: number;
  maximum: number;
  problem?: string;
  onChange: (value: number) => void;
};

export function CountRow({ id, kind, name, label, value, expected, maximum, problem, onChange }: CountRowProps) {
  const { messages, format } = useLocalization();
  const noteId = useId();
  const isEdited = value !== expected;
  const expectedText = kind === "units" ? format.units(expected) : format.scaleKilograms(expected);
  return (
    <li
      id={countRowId(id)}
      className="makes-room-for-problem flex min-h-15 items-center gap-1 px-4 py-2 select-none sheet:px-5"
    >
      <div className="min-w-0 flex-1">
        <span className="font-medium">{name}</span>
        {(problem || isEdited) && (
          <span
            id={noteId}
            className={problem ? "block text-note font-medium text-alert" : "block text-note text-soft"}
          >
            {problem ?? messages.previously(expectedText)}
          </span>
        )}
      </div>
      <Button
        variant="icon"
        aria-label={messages.production.useExpected(name, expectedText)}
        onClick={({ currentTarget }) => {
          onChange(expected);
          focusFieldOfRow(currentTarget);
        }}
        className={isEdited ? undefined : "invisible"}
      >
        <Undo2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
      </Button>
      <NumberField
        kind={kind}
        label={label}
        value={value}
        maximum={maximum}
        isEdited={isEdited}
        descriptionId={problem || isEdited ? noteId : undefined}
        onChange={onChange}
        className="w-28 shrink-0 sheet:w-32"
      />
    </li>
  );
}

export function focusCountRow(id: string): void {
  document.getElementById(countRowId(id))?.querySelector("input")?.focus();
}

function countRowId(id: string): string {
  return `count-${id}`;
}

import { Minus, Plus } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "../button";
import { cn } from "../cn";
import { NumberField } from "../number-field";

type QuantityRowProps = {
  name: string;
  note?: string;
  detail?: string;
  label: string;
  value: number;
  step: number;
  maximum: number;
  isEdited: boolean;
  replacement?: string;
  startsFocused?: boolean;
  onChange: (value: number, isRefused?: boolean) => void;
  action?: ReactNode;
};

export function QuantityRow({
  name,
  note,
  detail,
  label,
  value,
  step,
  maximum,
  isEdited,
  replacement,
  startsFocused,
  onChange,
  action,
}: QuantityRowProps) {
  const { messages, format } = useLocalization();
  const noteId = useId();
  const stepText = format.units(step);
  return (
    <li className="item-card makes-room-for-problem flex min-h-15 flex-wrap items-center gap-1 px-2.5 py-1.5 select-none sheet:px-3">
      <div className={cn("min-w-0 flex-1", replacement && "text-soft")}>
        {replacement ?? name}
        {note && !replacement && (
          <span id={noteId} className="block text-note text-soft">
            {note}
          </span>
        )}
      </div>
      {!replacement && (
        <div
          className={cn(
            "flex w-36 shrink-0 items-center rounded-control border border-field bg-white -outline-offset-1 has-[input:focus]:outline-2 has-[input:focus]:outline-accent sheet:w-38",
            isEdited && "border-butter-edge bg-butter",
            "has-[input[aria-invalid=true]]:bg-white has-[input[aria-invalid=true]]:outline-2 has-[input[aria-invalid=true]]:outline-alert",
          )}
        >
          <Button
            variant="step"
            repeats
            aria-label={messages.decrease(stepText, label)}
            onClick={() => onChange(Math.max(0, value - step))}
          >
            <Minus aria-hidden="true" className="size-4" />
          </Button>
          <NumberField
            kind="units"
            look="bare"
            label={label}
            value={value}
            maximum={maximum}
            descriptionId={note ? noteId : undefined}
            autoFocus={startsFocused}
            onChange={onChange}
            className="min-w-0 flex-1"
          />
          <Button
            variant="step"
            repeats
            aria-label={messages.increase(stepText, label)}
            onClick={() => onChange(Math.min(maximum, value + step))}
          >
            <Plus aria-hidden="true" className="size-4" />
          </Button>
        </div>
      )}
      {action && <div className="-mr-2">{action}</div>}
      {detail && <p className="w-full text-note text-soft">{detail}</p>}
    </li>
  );
}

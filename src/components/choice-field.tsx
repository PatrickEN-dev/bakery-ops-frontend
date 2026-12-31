import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { cn } from "./cn";
import { fieldBox } from "./text-field";

type ChoiceFieldProps<Value extends string> = {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  isEdited?: boolean;
  descriptionId?: string;
  autoFocus?: boolean;
  onChange: (value: Value) => void;
};

export function ChoiceField<Value extends string>({
  label,
  options,
  value,
  isEdited = false,
  descriptionId,
  autoFocus,
  onChange,
}: ChoiceFieldProps<Value>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          aria-describedby={descriptionId}
          autoFocus={autoFocus}
          onChange={(event) => {
            const chosen = options.find((option) => option.value === event.currentTarget.value);
            if (chosen) onChange(chosen.value);
          }}
          className={cn(fieldBox, "appearance-none pr-10", isEdited && "border-butter-edge bg-butter")}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-3.5 right-3 size-4 text-soft" />
      </div>
    </div>
  );
}

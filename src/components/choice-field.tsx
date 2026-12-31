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
  problem?: string;
  onChange: (value: Value) => void;
};

export function ChoiceField<Value extends string>({
  label,
  options,
  value,
  isEdited = false,
  descriptionId,
  autoFocus,
  problem,
  onChange,
}: ChoiceFieldProps<Value>) {
  const id = useId();
  const problemId = useId();
  const descriptionIds = [problem && problemId, descriptionId].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          aria-invalid={problem !== undefined}
          aria-describedby={descriptionIds || undefined}
          data-refused={problem ? "" : undefined}
          autoFocus={autoFocus}
          onChange={(event) => {
            const chosen = options.find((option) => option.value === event.currentTarget.value);
            if (chosen) onChange(chosen.value);
          }}
          className={cn(
            fieldBox,
            "appearance-none pr-10",
            isEdited && "border-butter-edge bg-butter",
            problem && "outline-2 outline-alert focus:outline-alert",
          )}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-3.5 right-3 size-4 text-soft" />
      </div>
      {problem && (
        <p id={problemId} role="alert" className="mt-1 font-medium text-alert">
          {problem}
        </p>
      )}
    </div>
  );
}

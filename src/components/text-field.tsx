import { useId, type ComponentProps } from "react";
import { cn } from "./cn";

export const fieldBox =
  "mt-1 block h-11 w-full min-w-0 rounded-control border border-field bg-white px-3 -outline-offset-1 hover:border-ink focus:outline-2 focus:outline-accent";

type TextFieldProps = Pick<ComponentProps<"input">, "type" | "min" | "max" | "maxLength" | "autoFocus"> & {
  label: string;
  name?: string;
  value: string;
  hint?: string;
  problem?: string;
  isEdited?: boolean;
  suggestions?: readonly string[];
  onChange: (value: string) => void;
};

export function TextField({
  label,
  name,
  hint,
  problem,
  isEdited = false,
  suggestions,
  onChange,
  ...input
}: TextFieldProps) {
  const inputId = useId();
  const problemId = useId();
  const hintId = useId();
  const suggestionsId = useId();
  const descriptionIds = [problem && problemId, hint && hintId].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={inputId} className="font-medium">
        {label}
      </label>
      <input
        id={inputId}
        autoComplete="off"
        list={suggestions && suggestionsId}
        aria-label={name}
        aria-invalid={problem !== undefined}
        aria-describedby={descriptionIds || undefined}
        onChange={(event) => onChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
        className={cn(
          fieldBox,
          isEdited && "border-butter-edge bg-butter",
          problem !== undefined && "bg-white outline-2 outline-alert focus:outline-alert",
        )}
        {...input}
      />
      {suggestions && (
        <datalist id={suggestionsId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      )}
      {problem && (
        <p id={problemId} role="alert" className="mt-1 font-medium text-alert">
          {problem}
        </p>
      )}
      {hint && (
        <p id={hintId} className="mt-1 text-soft">
          {hint}
        </p>
      )}
    </div>
  );
}

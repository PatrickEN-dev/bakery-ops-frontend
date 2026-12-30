import { useId, type ComponentProps } from "react";
import { cn } from "./cn";

type TextFieldProps = Pick<ComponentProps<"input">, "type" | "min" | "max" | "maxLength"> & {
  label: string;
  value: string;
  hint?: string;
  problem?: string;
  isEdited?: boolean;
  onChange: (value: string) => void;
};

export function TextField({ label, hint, problem, isEdited = false, onChange, ...input }: TextFieldProps) {
  const inputId = useId();
  const problemId = useId();
  const hintId = useId();
  const descriptionIds = [problem && problemId, hint && hintId].filter(Boolean).join(" ");
  return (
    <div className="py-2">
      <label htmlFor={inputId} className="font-medium">
        {label}
      </label>
      <input
        id={inputId}
        autoComplete="off"
        aria-invalid={problem !== undefined}
        aria-describedby={descriptionIds || undefined}
        onChange={(event) => onChange(event.currentTarget.value)}
        className={cn(
          "mt-1 block h-11 w-full min-w-0 rounded-control border border-field bg-white px-3 -outline-offset-1 hover:border-ink focus:outline-2 focus:outline-accent",
          isEdited && "border-butter-edge bg-butter",
          problem !== undefined && "bg-white outline-2 outline-alert focus:outline-alert",
        )}
        {...input}
      />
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

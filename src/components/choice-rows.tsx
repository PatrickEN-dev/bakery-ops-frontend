import { useId } from "react";

type ChoiceRowsProps<Value extends string> = {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value | null;
  problem?: string;
  onChange: (value: Value) => void;
};

export function ChoiceRows<Value extends string>({ label, options, value, problem, onChange }: ChoiceRowsProps<Value>) {
  const id = useId();
  const problemId = `${id}problem`;
  return (
    <fieldset aria-describedby={problem ? problemId : undefined}>
      <legend className="mb-1 font-medium">{label}</legend>
      {problem && (
        <p id={problemId} role="alert" className="mb-1 font-medium text-alert">
          {problem}
        </p>
      )}
      <div className="divide-y divide-line-soft overflow-hidden rounded-control border border-field">
        {options.map((option, index) => (
          <label
            key={option.value}
            className="flex min-h-12 cursor-pointer items-center gap-3 px-3 -outline-offset-2 outline-accent hover:bg-tint has-checked:bg-band has-checked:font-semibold has-focus-visible:outline-2"
          >
            <input
              type="radio"
              name={id}
              checked={option.value === value}
              data-refused={problem && index === 0 ? "" : undefined}
              onChange={() => onChange(option.value)}
              className="size-4.5 shrink-0 accent-accent outline-none"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

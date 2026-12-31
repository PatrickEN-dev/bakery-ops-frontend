import { useId } from "react";

type SegmentedControlProps<Value extends string | number> = {
  legend: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
};

export function SegmentedControl<Value extends string | number>({
  legend,
  options,
  value,
  onChange,
}: SegmentedControlProps<Value>) {
  const name = useId();
  return (
    <fieldset className="glides flex w-max rounded-control bg-side p-0.75 [--chosen-radius:var(--radius-field)] max-sheet:w-full">
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="relative flex h-9.5 items-center justify-center rounded-field px-3.5 font-medium whitespace-nowrap text-soft outline-accent hover:text-ink has-checked:font-semibold has-checked:text-ink has-focus-visible:outline-2 max-sheet:flex-1 pointer-coarse:h-11 forced-colors:has-checked:outline-2 forced-colors:has-checked:outline-[Highlight]"
        >
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onClick={(event) => {
              const isSecondClickOfDoubleClick = event.detail > 1;
              if (isSecondClickOfDoubleClick) event.preventDefault();
            }}
            onChange={() => onChange(option.value)}
            className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

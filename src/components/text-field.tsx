import { cn } from "./cn";

export const fieldBox =
  "mt-1 block h-11 w-full rounded-control border border-field bg-white px-3 font-normal -outline-offset-1 hover:border-ink focus:outline-2 focus:outline-accent";

const MAX_CHARACTERS = 40;

type TextFieldProps = {
  label: string;
  value: string;
  isEdited?: boolean;
  autoFocus?: boolean;
  onChange: (value: string) => void;
};

export function TextField({ label, value, isEdited = false, autoFocus, onChange }: TextFieldProps) {
  return (
    <label className="block font-medium">
      {label}
      <input
        type="text"
        value={value}
        maxLength={MAX_CHARACTERS}
        autoComplete="off"
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
        className={cn(fieldBox, isEdited && "border-butter-edge bg-butter")}
      />
    </label>
  );
}

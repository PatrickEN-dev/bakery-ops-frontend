import { FileUp } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/button";

const ACCEPTED = ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";

type FileButtonProps = {
  label: string;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  onChoose: (files: File[]) => void;
};

export function FileButton({ label, variant = "primary", disabled = false, onChoose }: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        variant={variant}
        focusableWhenDisabled
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="gap-2.5 max-sheet:w-full"
      >
        <FileUp aria-hidden="true" className="size-4.5" />
        {label}
      </Button>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED}
        tabIndex={-1}
        aria-label={label}
        onChange={({ currentTarget }) => {
          const files = [...(currentTarget.files ?? [])];
          currentTarget.value = "";
          onChoose(files);
        }}
        className="sr-only"
      />
    </>
  );
}

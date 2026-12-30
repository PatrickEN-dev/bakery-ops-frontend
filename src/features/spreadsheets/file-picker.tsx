import { cn } from "cn";
import { FileUp } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Button } from "@/components/button";
import { useLocalization } from "@/i18n/localization-provider";

const ACCEPTED = ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";

type FilePickerProps = { isReading: boolean; children: ReactNode; onChoose: (files: File[]) => void };

export function FilePicker({ isReading, children, onChoose }: FilePickerProps) {
  const { messages } = useLocalization();
  const text = messages.spreadsheets;
  const input = useRef<HTMLInputElement>(null);
  const [isUnderFile, setIsUnderFile] = useState(false);

  useEffect(() => {
    const keepThePage = (event: Event) => event.preventDefault();
    addEventListener("dragover", keepThePage);
    addEventListener("drop", keepThePage);
    return () => {
      removeEventListener("dragover", keepThePage);
      removeEventListener("drop", keepThePage);
    };
  }, []);

  function handleDragLeave({ currentTarget, relatedTarget }: DragEvent<HTMLDivElement>) {
    if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) setIsUnderFile(false);
  }

  return (
    <div
      onDragEnter={() => setIsUnderFile(true)}
      onDragLeave={handleDragLeave}
      onDrop={(event) => {
        setIsUnderFile(false);
        onChoose([...event.dataTransfer.files]);
      }}
      className={cn(
        "grid justify-items-center gap-2 rounded-panel border border-dashed px-4 py-8 text-center sheet:py-14",
        isUnderFile ? "border-accent bg-band" : "border-field bg-white",
      )}
    >
      <Button
        focusableWhenDisabled
        disabled={isReading}
        onClick={() => input.current?.click()}
        className="gap-2.5 max-sheet:w-full"
      >
        <FileUp aria-hidden="true" className="size-4.5" />
        {text.choose}
      </Button>
      <p className="font-medium max-sheet:hidden">{isUnderFile ? text.release : text.drop}</p>
      <p className="max-w-100 text-soft">{text.hint}</p>
      {children}
      <input
        ref={input}
        type="file"
        accept={ACCEPTED}
        tabIndex={-1}
        aria-label={text.choose}
        onChange={({ currentTarget }) => {
          const files = [...(currentTarget.files ?? [])];
          currentTarget.value = "";
          onChoose(files);
        }}
        className="sr-only"
      />
    </div>
  );
}

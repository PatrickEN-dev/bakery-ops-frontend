import { cn } from "cn";
import { useState, type DragEvent, type ReactNode } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { FileButton } from "./file-button";

type FilePickerProps = { isReading: boolean; children: ReactNode; onChoose: (files: File[]) => void };

export function FilePicker({ isReading, children, onChoose }: FilePickerProps) {
  const { messages } = useLocalization();
  const text = messages.spreadsheets;
  const [isUnderFile, setIsUnderFile] = useState(false);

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
      <FileButton label={text.choose} disabled={isReading} onChoose={onChoose} />
      <p className="font-medium max-sheet:hidden">{isUnderFile ? text.release : text.drop}</p>
      <p className="max-w-100 text-soft">{text.hint}</p>
      {children}
    </div>
  );
}

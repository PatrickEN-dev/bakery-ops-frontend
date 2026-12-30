import { FileUp } from "lucide-react";
import { useState, type DragEvent, type ReactNode } from "react";
import { Button } from "@/components/button";
import { cn } from "@/components/cn";
import { useLocalization } from "@/i18n/localization-provider";

type FilePickerProps = {
  isReading: boolean;
  children: ReactNode;
  onOpenDialog: () => void;
  onDropFiles: (files: File[]) => void;
};

export function FilePicker({ isReading, children, onOpenDialog, onDropFiles }: FilePickerProps) {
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
        onDropFiles([...event.dataTransfer.files]);
      }}
      className={cn(
        "grid justify-items-center gap-2 rounded-panel border border-dashed px-4 py-8 text-center sheet:py-14",
        isUnderFile ? "border-accent bg-band" : "border-field bg-white",
      )}
    >
      <Button focusableWhenDisabled disabled={isReading} onClick={onOpenDialog} className="gap-2.5 max-sheet:w-full">
        <FileUp aria-hidden="true" className="size-4.5" />
        {text.choose}
      </Button>
      <p className="font-medium max-sheet:hidden">{isUnderFile ? text.release : text.drop}</p>
      <p className="max-w-100 text-soft">{text.hint}</p>
      {children}
    </div>
  );
}

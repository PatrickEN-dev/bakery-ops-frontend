import { Printer } from "lucide-react";
import { useId, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { Button } from "./button";
import { keptValue, useKeptValue } from "./kept-value";

const chosenPaper = keptValue<string | null>(null);

type PaperButtonProps = { label: string; className?: string; children: ReactNode };

export function PaperButton({ label, className, children }: PaperButtonProps) {
  const id = useId();
  const isChosen = useKeptValue(chosenPaper) === id;

  function print() {
    flushSync(() => chosenPaper.write(id));
    window.print();
  }

  return (
    <>
      <Button variant="quiet" onClick={print} className={className}>
        <Printer aria-hidden="true" className="size-4" />
        {label}
      </Button>
      {isChosen && createPortal(children, document.body)}
    </>
  );
}

import { ChevronDown } from "lucide-react";
import { Button } from "./button";
import { cn } from "./cn";

type ShowAllButtonProps = { isOpen: boolean; label: string; onToggle: () => void; className?: string };

export function ShowAllButton({ isOpen, label, onToggle, className }: ShowAllButtonProps) {
  return (
    <Button variant="quiet" aria-expanded={isOpen} onClick={onToggle} className={className}>
      {label}
      <ChevronDown aria-hidden="true" className={cn("size-4", isOpen && "rotate-180")} />
    </Button>
  );
}

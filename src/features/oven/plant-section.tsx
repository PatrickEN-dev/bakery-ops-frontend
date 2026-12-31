import { ChevronDown } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { focusRefusedField } from "@/components/move-focus";

type PlantSectionProps = { title: string; startsOpen?: boolean; children: ReactNode };

export function PlantSection({ title, startsOpen = false, children }: PlantSectionProps) {
  const details = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={details} open={startsOpen} className="group border-b border-line-soft last:border-b-0">
      <summary
        onClick={(event) => {
          if (focusRefusedField(details.current)) event.preventDefault();
        }}
        className="flex min-h-14 items-center justify-between gap-4 text-section font-semibold -outline-offset-2"
      >
        {title}
        <ChevronDown
          aria-hidden="true"
          className="size-4.5 shrink-0 text-soft transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="grid gap-1.5 pb-4">{children}</div>
    </details>
  );
}

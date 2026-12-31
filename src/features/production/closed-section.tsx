import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

type ClosedSectionProps = { title: string; note?: string; children: ReactNode };

export function ClosedSection({ title, note, children }: ClosedSectionProps) {
  return (
    <details className="card lands group overflow-hidden bg-white">
      <summary className="flex min-h-12 items-center gap-4 rounded-panel px-4 font-medium -outline-offset-2">
        <span className="flex-1">{title}</span>
        {note && <span className="font-normal text-soft">{note}</span>}
        <ChevronDown aria-hidden="true" className="size-4.5 text-soft transition-transform group-open:rotate-180" />
      </summary>
      <div className="p-2 pt-0">{children}</div>
    </details>
  );
}

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

type ClosedSectionProps = { title: string; note?: string; children: ReactNode };

export function ClosedSection({ title, note, children }: ClosedSectionProps) {
  return (
    <details className="lands group">
      <summary className="card flex min-h-12 items-center gap-4 bg-white px-4 font-medium -outline-offset-2">
        <span className="flex-1">{title}</span>
        {note && <span className="font-normal text-soft">{note}</span>}
        <ChevronDown aria-hidden="true" className="size-4.5 text-soft transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-1.5">{children}</div>
    </details>
  );
}

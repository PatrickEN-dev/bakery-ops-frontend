import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export function FoldedSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="item-card flex min-h-12 items-center justify-between gap-4 px-3.5 font-semibold hover:border-item-edge">
        {title}
        <ChevronDown
          aria-hidden="true"
          className="size-4.5 shrink-0 text-soft transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="mt-1.5 mb-3">{children}</div>
    </details>
  );
}

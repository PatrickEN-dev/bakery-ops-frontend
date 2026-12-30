import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

type DisclosureProps = {
  title: ReactNode;
  figure: ReactNode;
  detail: ReactNode;
  figureDetail?: ReactNode;
  startsOpen?: boolean;
  children: ReactNode;
};

export function Disclosure({ title, figure, detail, figureDetail, startsOpen, children }: DisclosureProps) {
  return (
    <details open={startsOpen} className="group border-t border-line-soft first:border-t-0">
      <summary className="grid grid-cols-[minmax(0,1fr)_auto_1.25rem] items-center gap-x-3 gap-y-1.5 px-4 py-3 -outline-offset-2 group-open:bg-band">
        <span className="font-semibold first-letter:uppercase">{title}</span>
        <span className="text-right text-result font-semibold">{figure}</span>
        <ChevronDown
          aria-hidden="true"
          className="col-start-3 row-span-2 row-start-1 size-5 text-soft transition-transform group-open:rotate-180"
        />
        <span className="text-note text-soft">{detail}</span>
        <span className="text-right text-note text-soft">{figureDetail}</span>
      </summary>
      {children}
    </details>
  );
}

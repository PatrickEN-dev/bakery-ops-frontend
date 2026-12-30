import { cn } from "cn";
import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export function AlertNotice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex min-h-14 animate-appear items-center gap-2 bg-alert-pale px-4 py-2 font-semibold text-alert sheet:min-h-10 sheet:rounded-control sheet:px-3",
        className,
      )}
    >
      <TriangleAlert aria-hidden="true" className="size-4.5 shrink-0" />
      {children}
    </div>
  );
}

import type { ReactNode } from "react";
import { cn } from "./cn";

type WorkAreaProps = {
  answer: ReactNode;
  cards?: ReactNode;
  panel?: ReactNode;
  usesFullWidth?: boolean;
  children?: ReactNode;
};

export function WorkArea({ answer, cards, panel, usesFullWidth = false, children }: WorkAreaProps) {
  return (
    <div
      className={cn(
        "grid gap-3 sheet:gap-x-6 sheet:gap-y-5",
        (panel || !usesFullWidth) &&
          "sheet:grid-cols-[minmax(0,1fr)_22.5rem] sheet:grid-rows-[auto_1fr] wide:grid-cols-[minmax(0,1fr)_26rem] wide:gap-x-8",
      )}
    >
      {answer}
      <div className="empty:hidden sheet:col-start-2 sheet:row-span-2 sheet:row-start-1">
        {cards && (
          <div className={cn("wait-1 grid gap-3 sheet:sticky sheet:top-9", panel && "sheet:invisible")}>{cards}</div>
        )}
        {panel}
      </div>
      {children && <div className="min-w-0 sheet:col-start-1">{children}</div>}
    </div>
  );
}

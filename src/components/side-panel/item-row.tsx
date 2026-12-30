import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { cn } from "../cn";
import { usePanel } from "./use-panel";

const layouts = {
  row: "sheet:px-5",
  column:
    "sheet:row-span-2 sheet:grid sheet:grid-rows-subgrid sheet:items-stretch sheet:p-4 sheet:@max-xl:px-2 wide:@min-xl:p-5",
};

type ItemRowProps = {
  item: string;
  action: "change" | "see";
  layout?: keyof typeof layouts;
  className?: string;
  children: ReactNode;
};

export function ItemRow({ item, action, layout = "row", className, children }: ItemRowProps) {
  const { messages } = useLocalization();
  const panel = usePanel();
  return (
    <button
      type="button"
      {...panel.triggerFor(item)}
      className={cn(
        "group/row flex w-full items-center gap-3 px-4 text-left -outline-offset-2 transition-colors hover:bg-tint aria-expanded:bg-band data-saved:animate-saved sheet:gap-5",
        layouts[layout],
      )}
    >
      <span className="sr-only">{messages.rowActions[action]} </span>
      <span className={cn("min-w-0 flex-1", className)}>{children}</span>
      {layout === "row" && <RowIcon />}
    </button>
  );
}

export function RowIcon({ className }: { className?: string }) {
  return (
    <ChevronRight
      aria-hidden="true"
      className={cn(
        "size-4.5 shrink-0 stroke-[1.75] text-soft transition duration-150 motion-safe:group-hover/row:translate-x-0.75 group-hover/row:text-ink group-aria-expanded/row:text-accent",
        className,
      )}
    />
  );
}

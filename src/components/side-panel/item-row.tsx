import { cn } from "cn";
import { ChevronRight, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { usePanel } from "./use-panel";

const icons = { change: Pencil, see: ChevronRight };

const layouts = {
  row: "sheet:px-5",
  column: "h-full sheet:p-4 wide:p-5",
};

type ItemRowProps = {
  item: string;
  action: keyof typeof icons;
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
      id={itemRowId(item)}
      aria-expanded={panel.item === item}
      onClick={() => panel.open(item)}
      className={cn(
        "group/row flex w-full items-center gap-3 px-4 text-left -outline-offset-2 transition-colors hover:bg-tint aria-expanded:bg-band sheet:gap-5",
        layouts[layout],
      )}
    >
      <span className="sr-only">{messages.rowActions[action]} </span>
      <span className={cn("min-w-0 flex-1", className)}>{children}</span>
      {layout === "row" && <RowIcon action={action} />}
    </button>
  );
}

export function RowIcon({ action, className }: { action: keyof typeof icons; className?: string }) {
  const Icon = icons[action];
  return (
    <Icon
      aria-hidden="true"
      className={cn(
        "size-4.5 shrink-0 stroke-[1.75] text-soft group-hover/row:text-ink group-aria-expanded/row:text-accent",
        className,
      )}
    />
  );
}

export function itemRowId(item: string): string {
  return `row-${item}`;
}

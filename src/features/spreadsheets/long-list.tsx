import { useState, type ReactNode } from "react";
import { ShowAllButton } from "@/components/show-all-button";
import { useLocalization } from "@/i18n/localization-provider";

const SHOWN_FIRST = 10;

type LongListProps<Item> = { items: readonly Item[]; children: (shown: readonly Item[]) => ReactNode };

export function LongList<Item>({ items, children }: LongListProps<Item>) {
  const { messages, format } = useLocalization();
  const text = messages.spreadsheets;
  const [showsAll, setShowsAll] = useState(false);
  return (
    <>
      {children(showsAll ? items : items.slice(0, SHOWN_FIRST))}
      {items.length > SHOWN_FIRST && (
        <ShowAllButton
          isOpen={showsAll}
          label={showsAll ? text.showFewer : text.showAll(format.units(items.length))}
          onToggle={() => setShowsAll(!showsAll)}
          className="px-1 sheet:px-5"
        />
      )}
    </>
  );
}

import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import { useLocalization } from "@/i18n/localization-provider";

const SHOWN_FIRST = 10;

export function useFirstItems<Item>(items: readonly Item[]): { shown: readonly Item[]; showAll: ReactNode } {
  const { messages, format } = useLocalization();
  const [showsAll, setShowsAll] = useState(false);
  if (showsAll || items.length <= SHOWN_FIRST) return { shown: items, showAll: null };
  return {
    shown: items.slice(0, SHOWN_FIRST),
    showAll: (
      <Button variant="quiet" onClick={() => setShowsAll(true)} className="px-1 sheet:px-5">
        {messages.spreadsheets.showAll(format.units(items.length))}
        <ChevronDown aria-hidden="true" className="size-4" />
      </Button>
    ),
  };
}

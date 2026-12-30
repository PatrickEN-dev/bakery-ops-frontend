import { useSearchParams } from "next/navigation";
import { valueSeen, withChange, withValuesSeen, type PanelValues } from "./panel-draft";
import { usePanelState } from "./panel-provider";

const ITEM_PARAMETER = "item";

export function usePanel() {
  const requestedItem = useSearchParams().get(ITEM_PARAMETER);
  const { draft, setDraft, departure, setDeparture } = usePanelState();
  const item = draft?.item ?? requestedItem;

  return {
    item,
    changes: draft?.changes ?? {},
    hasChanges: draft !== null,
    isLeaving: draft !== null && (draft.item !== requestedItem || departure !== null),

    open: showItem,
    triggerFor: (triggeredItem: string) => ({
      id: panelTriggerId(triggeredItem),
      "aria-expanded": triggeredItem === item,
      onClick: () => showItem(triggeredItem),
    }),
    close: hideItem,

    change(key: string, value: number | null, savedValue: number | null, isRefused?: boolean) {
      if (item !== null) setDraft((current) => withChange(current, { item, key, value, savedValue, isRefused }));
    },

    valueSeen: (key: string, savedValue: number | null) => valueSeen(draft, key, savedValue),

    seeValues(savedValues: PanelValues) {
      setDraft((current) => current && withValuesSeen(current, savedValues));
    },

    keepEditing() {
      setDeparture(null);
      if (item !== null && item !== requestedItem) showItem(item);
    },

    finish() {
      setDraft(null);
      setDeparture(null);
      if (departure) departure.leave();
      else if (item === requestedItem) hideItem();
    },
  };
}

export function panelTriggerId(item: string): string {
  return `opens-${item}`;
}

function showItem(item: string): void {
  const { hasItem, url } = addressWith(item);
  if (hasItem) history.replaceState({ isPanelOnTopOfScreen: history.state?.isPanelOnTopOfScreen }, "", url);
  else history.pushState({ isPanelOnTopOfScreen: true }, "", url);
}

function hideItem(): void {
  if (history.state?.isPanelOnTopOfScreen) history.back();
  else history.replaceState(null, "", addressWith(null).url);
}

function addressWith(item: string | null): { hasItem: boolean; url: string } {
  const parameters = new URLSearchParams(location.search);
  const hasItem = parameters.has(ITEM_PARAMETER);
  if (item === null) parameters.delete(ITEM_PARAMETER);
  else parameters.set(ITEM_PARAMETER, item);
  const search = parameters.size > 0 ? `?${parameters}` : "";
  return { hasItem, url: `${location.pathname}${search}` };
}

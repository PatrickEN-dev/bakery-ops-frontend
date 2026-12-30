import { useSearchParams } from "next/navigation";
import { addressWith, replaceAddress } from "../address";
import { valueSeen, withChange, withText, withValuesSeen, type PanelValues } from "./panel-draft";
import { usePanelState } from "./panel-provider";

const ITEM_PARAMETER = "item";

export function usePanel() {
  const requestedItem = useSearchParams().get(ITEM_PARAMETER);
  const { draft, setDraft, departure, setDeparture } = usePanelState();
  const item = draft?.item ?? requestedItem;

  return {
    item,
    changes: draft?.changes ?? {},
    texts: draft?.texts ?? {},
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

    changeText(key: string, text: string, savedText: string) {
      if (item !== null) setDraft((current) => withText(current, { item, key, text, savedText }));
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
  const isAnotherItemOpen = new URLSearchParams(location.search).has(ITEM_PARAMETER);
  if (isAnotherItemOpen) replaceAddress({ [ITEM_PARAMETER]: item });
  else history.pushState({ isPanelOnTopOfScreen: true }, "", addressWith({ [ITEM_PARAMETER]: item }));
}

function hideItem(): void {
  if (history.state?.isPanelOnTopOfScreen) history.back();
  else replaceAddress({ [ITEM_PARAMETER]: null });
}

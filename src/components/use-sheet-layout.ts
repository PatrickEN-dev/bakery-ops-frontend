import { useSyncExternalStore } from "react";

const SHEET_LAYOUT = "(min-width: 56.25rem)";

function subscribe(onChange: () => void) {
  const query = matchMedia(SHEET_LAYOUT);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useSheetLayout(): boolean {
  return useSyncExternalStore(subscribe, () => matchMedia(SHEET_LAYOUT).matches);
}

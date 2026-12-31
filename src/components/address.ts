type Parameters = Record<string, string | null>;
type EntryMarks = { isPanelOnTopOfScreen: boolean };

export function addressWith(changes: Parameters): string {
  const parameters = new URLSearchParams(location.search);
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) parameters.delete(name);
    else parameters.set(name, value);
  }
  const search = parameters.size > 0 ? `?${parameters}` : "";
  return `${location.pathname}${search}`;
}

export function pushAddress(changes: Parameters, marks: EntryMarks = { isPanelOnTopOfScreen: false }): void {
  history.pushState({ ...history.state, ...marks }, "", addressWith(changes));
  announceAddress();
}

export function replaceAddress(changes: Parameters): void {
  history.replaceState(history.state, "", addressWith(changes));
  announceAddress();
}

function announceAddress(): void {
  dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
}

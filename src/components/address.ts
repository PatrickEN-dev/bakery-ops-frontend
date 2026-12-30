type Parameters = Record<string, string | null>;

export function addressWith(changes: Parameters): string {
  const parameters = new URLSearchParams(location.search);
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) parameters.delete(name);
    else parameters.set(name, value);
  }
  const search = parameters.size > 0 ? `?${parameters}` : "";
  return `${location.pathname}${search}`;
}

export function replaceAddress(changes: Parameters): void {
  history.replaceState({ isPanelOnTopOfScreen: history.state?.isPanelOnTopOfScreen }, "", addressWith(changes));
}

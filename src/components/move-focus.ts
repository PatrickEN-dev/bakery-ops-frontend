export function focusRefusedField(container: HTMLElement | null): boolean {
  const field = container?.querySelector<HTMLInputElement>("input[aria-invalid=true]");
  field?.focus();
  field?.nextElementSibling?.scrollIntoView({ block: "nearest" });
  return field != null;
}

export function focusFieldOfRow(element: Element): void {
  element.closest("li")?.querySelector("input")?.focus();
}

export function focusPanelTitle(element: Element): void {
  element.closest("dialog")?.querySelector("h2")?.focus();
}

export function focusRefusedField(container: HTMLElement | null): boolean {
  const field = container?.querySelector<HTMLElement>("input[aria-invalid=true], [data-refused]");
  field?.focus();
  field?.nextElementSibling?.scrollIntoView({ block: "nearest" });
  return field != null;
}

export function focusFieldInside(id: string): void {
  document.getElementById(id)?.querySelector<HTMLElement>("input, button")?.focus();
}

export function focusFieldOfRow(element: Element): void {
  element.closest("li")?.querySelector("input")?.focus();
}

export function focusPanelTitle(element: Element): void {
  element.closest("dialog")?.querySelector("h2")?.focus();
}

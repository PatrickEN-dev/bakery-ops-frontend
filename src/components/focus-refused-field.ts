export function focusRefusedField(form: HTMLFormElement): boolean {
  const field = form.querySelector<HTMLInputElement>("input[aria-invalid=true]");
  field?.focus();
  return field !== null;
}

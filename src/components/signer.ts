const STORAGE_KEY = "bakery-ops-signer";

export function signerOfThisBrowser(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberSigner(name: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, name);
  } catch {
    return;
  }
}

export function forgetSigner(): void {
  rememberSigner("");
}

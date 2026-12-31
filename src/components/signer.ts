const STORAGE_KEY = "bakery-ops-signer";

export function lastSigner(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberSigner(name: string): void {
  const signer = name.trim();
  if (signer !== "") keep(signer);
}

export function forgetSigner(): void {
  keep("");
}

function keep(signer: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, signer);
  } catch {
    return;
  }
}

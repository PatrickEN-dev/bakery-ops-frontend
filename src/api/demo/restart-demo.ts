import { clearStoredState } from "./demo-api";

export function restartDemo(): void {
  try {
    clearStoredState(localStorage);
  } finally {
    location.reload();
  }
}

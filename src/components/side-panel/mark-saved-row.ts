import { movementEnd } from "../movement-end";
import { panelTriggerId } from "./use-panel";

export async function markSavedRow(item: string): Promise<void> {
  const row = document.getElementById(panelTriggerId(item));
  if (!row) return;
  row.setAttribute("data-saved", "");
  await movementEnd(row);
  row.removeAttribute("data-saved");
}

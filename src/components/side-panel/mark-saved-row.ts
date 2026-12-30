import { movementEnd } from "../movement-end";
import { panelTriggerId } from "./use-panel";

const FRAMES_UNTIL_A_NEW_ROW = 10;

export async function markSavedRow(item: string): Promise<void> {
  const row = await rowOf(item);
  if (!row) return;
  row.setAttribute("data-saved", "");
  await movementEnd(row);
  row.removeAttribute("data-saved");
}

async function rowOf(item: string): Promise<HTMLElement | null> {
  for (let frame = 0; frame < FRAMES_UNTIL_A_NEW_ROW; frame++) {
    const row = document.getElementById(panelTriggerId(item));
    if (row) return row;
    await new Promise(requestAnimationFrame);
  }
  return null;
}

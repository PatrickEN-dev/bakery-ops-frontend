const unsavedWork = new Set<"panel" | "day-close">();

export function markUnsaved(work: "panel" | "day-close", isUnsaved: boolean): void {
  if (isUnsaved) unsavedWork.add(work);
  else unsavedWork.delete(work);
  if (unsavedWork.size > 0) addEventListener("beforeunload", askBeforeUnloading);
  else removeEventListener("beforeunload", askBeforeUnloading);
}

export function forgetUnsavedWork(): void {
  markUnsaved("panel", false);
  markUnsaved("day-close", false);
}

function askBeforeUnloading(event: BeforeUnloadEvent): void {
  event.preventDefault();
}

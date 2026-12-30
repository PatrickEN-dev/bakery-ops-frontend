const unsavedWork = new Set<"panel" | "production">();

export function markUnsaved(work: "panel" | "production", isUnsaved: boolean): void {
  if (isUnsaved) unsavedWork.add(work);
  else unsavedWork.delete(work);
  if (unsavedWork.size > 0) addEventListener("beforeunload", askBeforeUnloading);
  else removeEventListener("beforeunload", askBeforeUnloading);
}

export function forgetUnsavedWork(): void {
  markUnsaved("panel", false);
  markUnsaved("production", false);
}

function askBeforeUnloading(event: BeforeUnloadEvent): void {
  event.preventDefault();
}

import { Plus } from "lucide-react";
import { Button } from "./button";
import { usePanel } from "./side-panel/use-panel";

export const NEW_ITEM = "new";

export function NewItemButton({ label }: { label: string }) {
  const { triggerFor } = usePanel();
  return (
    <Button variant="secondary" {...triggerFor(NEW_ITEM)} className="gap-2 max-sheet:w-full">
      <Plus aria-hidden="true" className="size-4.5" />
      {label}
    </Button>
  );
}

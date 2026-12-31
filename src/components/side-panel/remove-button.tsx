import { Trash2 } from "lucide-react";
import { Button } from "../button";

type RemoveButtonProps = { label: string; isRemoving: boolean; onRemove: () => void };

export function RemoveButton({ label, isRemoving, onRemove }: RemoveButtonProps) {
  return (
    <Button
      variant="quiet"
      focusableWhenDisabled
      disabled={isRemoving}
      onClick={() => onRemove()}
      className="text-alert hover:text-alert"
    >
      <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
      {label}
    </Button>
  );
}

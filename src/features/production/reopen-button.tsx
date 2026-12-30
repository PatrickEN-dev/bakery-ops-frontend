import { Pencil } from "lucide-react";
import { Button } from "@/components/button";
import { useLocalization } from "@/i18n/localization-provider";

type ReopenButtonProps = { isReopening: boolean; onReopen: () => void; className?: string };

export function ReopenButton({ isReopening, onReopen, className }: ReopenButtonProps) {
  const { messages } = useLocalization();
  return (
    <Button variant="quiet" focusableWhenDisabled disabled={isReopening} onClick={onReopen} className={className}>
      <Pencil aria-hidden="true" className="size-4" />
      {messages.production.reopen}
    </Button>
  );
}

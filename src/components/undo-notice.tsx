import { useMutation } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { useRef } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "./button";

type UndoNoticeProps = { text: string | null; onUndo: () => Promise<void>; onUndone: () => void };

export function UndoNotice({ text, onUndo, onUndone }: UndoNoticeProps) {
  const { messages } = useLocalization();
  const status = useRef<HTMLDivElement>(null);
  const undo = useMutation({
    mutationFn: onUndo,
    onSuccess: () => {
      onUndone();
      status.current?.focus();
    },
  });
  return (
    <div ref={status} role="status" tabIndex={-1} className="outline-none">
      {text && (
        <p className="flex animate-appear flex-wrap items-center gap-x-4 px-1 font-medium sheet:px-0">
          {text}
          <Button variant="quiet" focusableWhenDisabled disabled={undo.isPending} onClick={() => undo.mutate()}>
            <Undo2 aria-hidden="true" className="size-4" />
            {messages.undo}
          </Button>
        </p>
      )}
    </div>
  );
}

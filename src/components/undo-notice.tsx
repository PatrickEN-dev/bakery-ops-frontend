import { useMutation } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "./button";
import { SavedUntil } from "./saved-until";

type UndoNoticeProps = {
  text: string | null;
  link?: ReactNode;
  isReplaced?: boolean;
  onUndo: () => Promise<void>;
  onUndone: () => void;
};

export function UndoNotice({ text, link, isReplaced = false, onUndo, onUndone }: UndoNoticeProps) {
  const { messages } = useLocalization();
  const status = useRef<HTMLDivElement>(null);
  const [wasUndone, setWasUndone] = useState(false);
  if (wasUndone && (text || isReplaced)) setWasUndone(false);
  const undo = useMutation({
    mutationFn: onUndo,
    onSuccess: () => {
      onUndone();
      setWasUndone(true);
      status.current?.focus();
    },
  });
  return (
    <div ref={status} role="status" tabIndex={-1} className="outline-none">
      {text && (
        <>
          <p className="flex animate-appear flex-wrap items-center gap-x-4 px-1 font-medium wrap-anywhere sheet:px-0">
            {text}
            {link}
            <Button variant="quiet" focusableWhenDisabled disabled={undo.isPending} onClick={() => undo.mutate()}>
              <Undo2 aria-hidden="true" className="size-4" />
              {messages.undo}
            </Button>
          </p>
          <SavedUntil key={text} />
        </>
      )}
      {!text && wasUndone && <p className="px-1 font-medium sheet:px-0">{messages.undone}</p>}
    </div>
  );
}

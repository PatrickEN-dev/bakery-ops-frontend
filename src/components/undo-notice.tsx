import { useMutation } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { useRef } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "./button";

export type UndoableChange = { text: string; undo: () => Promise<void> };

type UndoNoticeProps = { change: UndoableChange | null; onUndone: () => void };

export function UndoNotice({ change, onUndone }: UndoNoticeProps) {
  const { messages } = useLocalization();
  const status = useRef<HTMLDivElement>(null);
  const undo = useMutation({
    mutationFn: async () => change?.undo(),
    onSuccess: () => {
      onUndone();
      status.current?.focus();
    },
  });
  return (
    <div ref={status} role="status" tabIndex={-1} className="outline-none">
      {change && (
        <p className="flex animate-appear flex-wrap items-center gap-x-4 px-1 font-medium sheet:px-0">
          {change.text}
          <Button variant="quiet" onClick={() => undo.mutate()}>
            <Undo2 aria-hidden="true" className="size-4" />
            {messages.undo}
          </Button>
        </p>
      )}
    </div>
  );
}

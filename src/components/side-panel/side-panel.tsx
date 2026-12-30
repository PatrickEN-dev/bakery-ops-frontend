import { ArrowLeft, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "../button";
import { useSheetLayout } from "../use-sheet-layout";
import { panelTriggerId, usePanel } from "./use-panel";

let isAnyPanelOpen = false;

type SidePanelProps = { title: string; description?: ReactNode; isModal?: boolean; children: ReactNode };

export function SidePanel({ title, description, isModal = false, children }: SidePanelProps) {
  const { messages } = useLocalization();
  const { item, close } = usePanel();
  const isSheetLayout = useSheetLayout();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (isAnyPanelOpen) dialog.current?.setAttribute("data-swapped", "");
  }, []);

  useEffect(() => {
    isAnyPanelOpen = true;
    return () => {
      isAnyPanelOpen = false;
    };
  }, []);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (isSheetLayout && !isModal) element?.show();
    else element?.showModal();
    return () => element?.close();
  }, [isSheetLayout, isModal]);

  useLayoutEffect(() => heading.current?.focus(), [item]);

  useEffect(() => {
    const screen = heading.current?.closest("main");
    return () => {
      const answer = screen?.querySelector("h2");
      const focused = document.activeElement;
      if (screen?.querySelector("dialog[open]") || focused === answer || focused?.matches("input")) return;
      const trigger = item !== null && screen?.querySelector<HTMLElement>(`#${CSS.escape(panelTriggerId(item))}`);
      (trigger || answer)?.focus();
    };
  }, [item]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onMouseDown={({ button, target, currentTarget }) => {
        const isOutside = button === 0 && target === currentTarget;
        if (isModal && isOutside) close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        close();
      }}
      className="fixed inset-0 z-30 h-dvh max-h-none w-full max-w-none animate-open flex-col bg-white text-ink backdrop:bg-ink/40 open:flex data-swapped:animate-clear sheet:left-auto sheet:w-100 sheet:shadow-panel wide:w-114"
    >
      <header className="flex items-start gap-2 px-3 pt-3 pb-2 sheet:px-6 sheet:pt-6 wide:px-8">
        <div className="min-w-0 flex-1 max-sheet:order-last max-sheet:pt-2">
          <h2
            ref={heading}
            id={titleId}
            tabIndex={-1}
            className="text-figure font-semibold outline-none first-letter:uppercase"
          >
            {title}
          </h2>
          {description && <p className="text-soft">{description}</p>}
        </div>
        <Button variant="icon" aria-label={messages.shell.close} onClick={close} className="sheet:-mr-3">
          <ArrowLeft aria-hidden="true" className="size-5.5 sheet:hidden" />
          <X aria-hidden="true" className="size-5 max-sheet:hidden" />
        </Button>
      </header>
      {children}
    </dialog>
  );
}

export function PanelBody({ isReadOnly = false, children }: { isReadOnly?: boolean; children: ReactNode }) {
  return (
    <div
      tabIndex={isReadOnly ? 0 : undefined}
      className="-outline-offset-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-14 sheet:px-6 wide:px-8"
    >
      {children}
    </div>
  );
}

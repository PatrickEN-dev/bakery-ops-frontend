import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

type QuestionDialogProps = {
  title: string;
  description: string;
  details?: ReactNode;
  onCancel: () => void;
  children: ReactNode;
};

export function QuestionDialog({ title, description, details, onCancel, children }: QuestionDialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] animate-appear overflow-y-auto rounded-panel on-white p-5 text-ink shadow-dialog backdrop:bg-ink/40 sheet:p-6"
    >
      <h2 id={`${id}-title`} className="text-section font-semibold">
        {title}
      </h2>
      <p id={`${id}-description`} className="mt-1 text-soft">
        {description}
      </p>
      {details}
      <div className="mt-5 grid gap-2 sheet:flex sheet:flex-row-reverse sheet:flex-wrap">{children}</div>
    </dialog>
  );
}

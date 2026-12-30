"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Button } from "./button";

type ConfirmDialogProps = {
  trigger: string;
  title: string;
  description: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
};

export function ConfirmDialog({ trigger, title, description, confirm, cancel, onConfirm }: ConfirmDialogProps) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="link" />}>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-20 bg-ink/40" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-20 w-[min(440px,calc(100vw-32px))] -translate-1/2 rounded-control bg-white p-6 shadow-overlay">
          <AlertDialog.Title className="text-section font-bold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2">{description}</AlertDialog.Description>
          <div className="mt-6 flex items-center justify-end gap-6">
            <AlertDialog.Close render={<Button variant="link" />}>{cancel}</AlertDialog.Close>
            <Button onClick={onConfirm}>{confirm}</Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

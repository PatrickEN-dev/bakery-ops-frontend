"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { restartDemo } from "@/api/demo/demo-api";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "./button";

const SOURCE_CODE_URL = "https://github.com/PatrickEN-dev/bakery-ops-frontend";

export function DemoNotice() {
  const { shell } = useLocalization().messages;
  return (
    <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-floor px-4 py-4 text-ink-soft sheet:px-8">
      <p>{shell.notice}</p>
      <AlertDialog.Root>
        <AlertDialog.Trigger render={<Button variant="link" />}>{shell.restore}</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-20 bg-ink/40" />
          <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-20 w-[min(440px,calc(100vw-32px))] -translate-1/2 rounded-control bg-white p-6 shadow-overlay">
            <AlertDialog.Title className="text-section font-bold">{shell.restoreTitle}</AlertDialog.Title>
            <AlertDialog.Description className="mt-2">{shell.restoreDescription}</AlertDialog.Description>
            <div className="mt-6 flex items-center justify-end gap-6">
              <AlertDialog.Close render={<Button variant="link" />}>{shell.cancel}</AlertDialog.Close>
              <Button onClick={restartDemo}>{shell.restoreConfirm}</Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
      <a href={SOURCE_CODE_URL} className="underline hover:decoration-2">
        {shell.sourceCode}
      </a>
    </footer>
  );
}

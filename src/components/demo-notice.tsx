"use client";

import { restartDemo } from "@/api/demo/restart-demo";
import { useLocalization } from "@/i18n/localization-provider";
import { ConfirmDialog } from "./ui/confirm-dialog";

const SOURCE_CODE_URL = "https://github.com/PatrickEN-dev/bakery-ops-frontend";

export function DemoNotice() {
  const { messages } = useLocalization();
  const { shell } = messages;
  return (
    <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-floor px-4 py-4 text-ink-soft sheet:px-8">
      <p>{shell.notice}</p>
      <ConfirmDialog
        trigger={shell.restore}
        title={shell.restoreTitle}
        description={shell.restoreDescription}
        confirm={shell.restoreConfirm}
        cancel={shell.cancel}
        onConfirm={restartDemo}
      />
      <a href={SOURCE_CODE_URL} className="underline hover:decoration-2">
        {shell.sourceCode}
      </a>
    </footer>
  );
}

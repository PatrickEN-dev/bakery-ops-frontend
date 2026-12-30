import { Dialog } from "@base-ui/react/dialog";
import { useLocalization } from "@/i18n/localization-provider";
import { Button, buttonStyles } from "../button";
import { cn } from "../cn";
import { RestoreDemo } from "./restore-demo";
import { SOURCE_CODE_URL } from "./source-code";

export function AboutDemo({ className }: { className?: string }) {
  const { shell } = useLocalization().messages;
  return (
    <Dialog.Root>
      <Dialog.Trigger className={cn("inline-flex items-center rounded-control font-medium", className)}>
        {shell.about}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-ink/40" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(27.5rem,calc(100vw-2rem))] -translate-1/2 rounded-panel bg-white p-6 shadow-dialog">
          <Dialog.Title className="text-section font-semibold">{shell.aboutTitle}</Dialog.Title>
          <Dialog.Description className="mt-1.5 text-soft">{shell.notice}</Dialog.Description>
          <div className="mt-3 flex flex-wrap gap-x-6">
            <RestoreDemo />
            <a href={SOURCE_CODE_URL} className={buttonStyles.link}>
              {shell.sourceCode}
            </a>
          </div>
          <Dialog.Close render={<Button variant="secondary" className="mt-4 w-full" />}>{shell.close}</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { restartDemo } from "@/api/demo/demo-api";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "../button";
import { forgetSigner } from "../signer";
import { forgetUnsavedWork } from "../unsaved-work";

export function RestoreDemo({ className }: { className?: string }) {
  const { shell } = useLocalization().messages;
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="link" className={className} />}>
        {shell.restore}
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-ink/40" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(27.5rem,calc(100vw-2rem))] -translate-1/2 rounded-panel bg-white p-6 shadow-dialog">
          <AlertDialog.Title className="text-section font-semibold">{shell.restoreTitle}</AlertDialog.Title>
          <AlertDialog.Description className="mt-1.5 text-soft">{shell.restoreDescription}</AlertDialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <AlertDialog.Close render={<Button variant="secondary" />}>{shell.cancel}</AlertDialog.Close>
            <Button
              onClick={() => {
                forgetUnsavedWork();
                forgetSigner();
                restartDemo();
              }}
            >
              {shell.restoreConfirm}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

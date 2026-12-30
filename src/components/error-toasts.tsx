"use client";

import { Toast } from "@base-ui/react/toast";
import type { ReactNode } from "react";
import { ApiError, type ApiErrorCode } from "@/api/api-error";
import { useLocalization } from "@/i18n/localization-provider";

type ErrorToast = { code: ApiErrorCode | "unexpected" };

const errorToasts = Toast.createToastManager<ErrorToast>();

let shownToastId: string | undefined;

export function showError(error: unknown): void {
  const code = error instanceof ApiError ? error.code : "unexpected";
  if (shownToastId) errorToasts.close(shownToastId);
  shownToastId = errorToasts.add({ data: { code }, timeout: 0 });
}

export function ErrorToastProvider({ children }: { children: ReactNode }) {
  const { messages } = useLocalization();
  return (
    <Toast.Provider toastManager={errorToasts}>
      {children}
      <Toast.Portal>
        <Toast.Viewport
          aria-label={messages.shell.notifications}
          className="fixed inset-x-3 bottom-[calc(var(--spacing-tab-bar)+0.75rem)] z-30 grid gap-2 sheet:right-6 sheet:bottom-6 sheet:left-auto sheet:w-95"
        >
          <ErrorToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ErrorToastList() {
  const { messages } = useLocalization();
  const { toasts } = Toast.useToastManager<ErrorToast>();
  return toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      className="animate-appear rounded-panel bg-ink text-white shadow-toast data-limited:hidden"
    >
      <Toast.Content className="flex items-start justify-between gap-4 px-4 py-3.5">
        <Toast.Title className="sr-only">{messages.shell.notifications}</Toast.Title>
        <Toast.Description>{messages.errors[toast.data?.code ?? "unexpected"]}</Toast.Description>
        <Toast.Close className="font-medium underline max-sheet:-my-3 max-sheet:min-h-11 sheet:min-h-6 underline-offset-3 focus-visible:outline-white">
          {messages.shell.close}
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

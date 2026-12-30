"use client";

import { Toast } from "@base-ui/react/toast";
import type { ReactNode } from "react";
import { ApiError, type ApiErrorCode } from "@/api/api-error";
import { useLocalization } from "@/i18n/localization-provider";

type ErrorToast = { code: ApiErrorCode | "unexpected" };

const errorToasts = Toast.createToastManager<ErrorToast>();

export function showError(error: unknown): void {
  const code = error instanceof ApiError ? error.code : "unexpected";
  errorToasts.add({ id: code, priority: "high", data: { code } });
}

export function ErrorToastProvider({ children }: { children: ReactNode }) {
  const { messages } = useLocalization();
  return (
    <Toast.Provider toastManager={errorToasts}>
      {children}
      <Toast.Portal>
        <Toast.Viewport
          aria-label={messages.shell.notifications}
          className="fixed inset-x-4 bottom-4 z-30 grid gap-2 sheet:left-auto sheet:w-[400px]"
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
      className="rounded-control bg-ink text-white shadow-overlay data-limited:hidden"
    >
      <Toast.Content className="flex items-start justify-between gap-4 p-4">
        <Toast.Description>{messages.errors[toast.data?.code ?? "unexpected"]}</Toast.Description>
        <Toast.Close className="min-h-6 underline underline-offset-3 focus-visible:outline-white">
          {messages.shell.close}
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

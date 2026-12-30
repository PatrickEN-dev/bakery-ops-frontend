"use client";

import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { restartDemo } from "@/api/demo/restart-demo";
import { Button } from "@/components/ui/button";
import { useLocalization } from "@/i18n/localization-provider";

export default function ScreenError({ retry }: { retry: () => void }) {
  const { messages } = useLocalization();
  const { reset } = useQueryErrorResetBoundary();
  return (
    <main className="px-4 py-6 sheet:px-8">
      <h1 className="text-title-compact font-bold sheet:text-title">{messages.failure.title}</h1>
      <p className="mt-3">{messages.failure.description}</p>
      <div className="mt-6 flex items-center gap-6">
        <Button
          onClick={() => {
            reset();
            retry();
          }}
        >
          {messages.failure.retry}
        </Button>
        <Button
          variant="link"
          onClick={restartDemo}
        >
          {messages.shell.restore}
        </Button>
      </div>
    </main>
  );
}

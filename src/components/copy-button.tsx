import { useState } from "react";
import { useLocalization } from "@/i18n/localization-provider";
import { Button, type buttonStyles } from "./button";

type CopyButtonProps = {
  text: string;
  label: string;
  copiedLabel: string;
  variant?: keyof typeof buttonStyles;
  descriptionId?: string;
  className?: string;
};

type CopyResult = { text: string; isCopied: boolean };

export function CopyButton({ text, label, copiedLabel, variant = "link", descriptionId, className }: CopyButtonProps) {
  const { messages } = useLocalization();
  const [lastResult, setLastResult] = useState<CopyResult | null>(null);
  const result = lastResult?.text === text ? lastResult : null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setLastResult({ text, isCopied: true });
    } catch {
      setLastResult({ text, isCopied: false });
    }
  }

  return (
    <>
      <Button variant={variant} aria-describedby={descriptionId} onClick={copy} className={className}>
        {result?.isCopied ? copiedLabel : label}
      </Button>
      <p role="status" className="basis-full empty:hidden has-[>.sr-only]:absolute">
        {result?.isCopied && <span className="sr-only">{copiedLabel}</span>}
        {result && !result.isCopied && messages.inventory.copyRefused}
      </p>
    </>
  );
}

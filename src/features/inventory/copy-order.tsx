import { CopyButton } from "@/components/copy-button";
import { useLocalization } from "@/i18n/localization-provider";

type CopyOrderProps = { order: string; descriptionId: string; className?: string };

export function CopyOrder({ order, descriptionId, className }: CopyOrderProps) {
  const text = useLocalization().messages.inventory;
  return (
    <CopyButton
      text={order}
      label={text.copyOrder}
      copiedLabel={text.orderCopied}
      descriptionId={descriptionId}
      className={className}
    />
  );
}

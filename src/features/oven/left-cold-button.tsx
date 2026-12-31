import { useMutation } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import type { Notice } from "@/components/notice";
import type { IsoDate } from "@/domain/calendar";
import { useLocalization } from "@/i18n/localization-provider";

type LeftColdButtonProps = {
  cartNumber: number;
  productionDate: IsoDate;
  label: string;
  className?: string;
  onSaved: (notice: Notice) => void;
};

export function LeftColdButton({ cartNumber, productionDate, label, className, onSaved }: LeftColdButtonProps) {
  const { messages } = useLocalization();
  const record = useMutation({
    mutationFn: () => bakeryApi.recordLeftCold({ productionDate, cartNumber, hasLeft: true }),
    onSuccess: () =>
      onSaved({
        text: messages.ovenFloor.cold.saved(messages.shopFloor.oven.cart(cartNumber)),
        undo: () => bakeryApi.recordLeftCold({ productionDate, cartNumber, hasLeft: false }),
      }),
  });
  return (
    <Button
      variant="secondary"
      focusableWhenDisabled
      disabled={record.isPending}
      onClick={() => record.mutate()}
      className={className}
    >
      {label}
    </Button>
  );
}

import type { BreadLoss } from "@/domain/night-floor";
import type { Cart } from "@/domain/oven-program";
import { useLocalization } from "@/i18n/localization-provider";
import { SidePanel } from "./side-panel/side-panel";

type BreadLossEditorProps = {
  loss: BreadLoss | null;
  cart?: Cart;
  onSaved?: (before: BreadLoss | null, after: BreadLoss | null) => void;
};

export function BreadLossEditor({ cart }: BreadLossEditorProps) {
  const { messages } = useLocalization();
  const { loss, oven } = messages.shopFloor;
  return <SidePanel title={cart ? loss.ofCart(oven.cart(cart.number)) : loss.title}>{null}</SidePanel>;
}

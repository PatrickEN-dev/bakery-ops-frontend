import { SidePanel } from "@/components/side-panel/side-panel";
import { useLocalization } from "@/i18n/localization-provider";

export function PlantEditor() {
  const { messages } = useLocalization();
  return <SidePanel title={messages.shopFloor.plant.title}>{null}</SidePanel>;
}

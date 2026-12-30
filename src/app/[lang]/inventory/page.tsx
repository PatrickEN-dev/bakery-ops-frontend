import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { InventoryScreen } from "@/features/inventory/inventory-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/inventory">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.inventory };
}

export default async function InventoryPage({ params }: PageProps<"/[lang]/inventory">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.inventory}>
      <InventoryScreen />
    </Screen>
  );
}

import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { SubTabs } from "@/components/sub-tabs";
import { SpecialOrdersScreen } from "@/features/special-orders/special-orders-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/orders/special-orders">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.specialOrders };
}

export default async function SpecialOrdersPage({ params }: PageProps<"/[lang]/orders/special-orders">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.orders}>
      <SubTabs section="orders" current="specialOrders" />
      <SpecialOrdersScreen />
    </Screen>
  );
}

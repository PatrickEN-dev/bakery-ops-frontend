import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { SubTabs } from "@/components/sub-tabs";
import { OrdersScreen } from "@/features/orders/orders-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/orders">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.orders };
}

export default async function OrdersPage({ params }: PageProps<"/[lang]/orders">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.orders}>
      <SubTabs section="orders" current="night" />
      <OrdersScreen />
    </Screen>
  );
}

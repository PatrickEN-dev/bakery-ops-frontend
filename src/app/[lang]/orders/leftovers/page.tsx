import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { SubTabs } from "@/components/sub-tabs";
import { LeftoversScreen } from "@/features/leftovers/leftovers-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/orders/leftovers">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.leftovers };
}

export default async function LeftoversPage({ params }: PageProps<"/[lang]/orders/leftovers">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.orders}>
      <SubTabs section="orders" current="leftovers" />
      <LeftoversScreen />
    </Screen>
  );
}

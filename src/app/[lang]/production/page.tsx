import type { Metadata } from "next";
import { NightTabs } from "@/components/night-tabs";
import { Screen } from "@/components/screen";
import { ProductionScreen } from "@/features/production/production-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/production">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.production };
}

export default async function ProductionPage({ params }: PageProps<"/[lang]/production">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.production}>
      <NightTabs current="/production" />
      <ProductionScreen />
    </Screen>
  );
}

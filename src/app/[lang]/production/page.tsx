import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { SubTabs } from "@/components/sub-tabs";
import { PastNightsLink } from "@/features/past-nights/past-nights-link";
import { ProductionScreen } from "@/features/production/production-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/production">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.production };
}

export default async function ProductionPage({ params }: PageProps<"/[lang]/production">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.production}>
      <SubTabs section="production" current="night" />
      <ProductionScreen />
      <PastNightsLink />
    </Screen>
  );
}

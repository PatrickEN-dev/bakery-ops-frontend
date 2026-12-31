import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { SubTabs } from "@/components/sub-tabs";
import { OvenScreen } from "@/features/oven/oven-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/production/oven">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.oven };
}

export default async function OvenPage({ params }: PageProps<"/[lang]/production/oven">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.production}>
      <SubTabs section="production" current="oven" />
      <OvenScreen />
    </Screen>
  );
}

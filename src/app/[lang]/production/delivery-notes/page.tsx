import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { DeliveryNotesScreen } from "@/features/delivery-notes/delivery-notes-screen";
import { localizationFor } from "@/i18n/localization";

export async function generateMetadata({ params }: PageProps<"/[lang]/production/delivery-notes">): Promise<Metadata> {
  return { title: localizationFor((await params).lang).messages.screens.deliveryNotes };
}

export default async function DeliveryNotesPage({ params }: PageProps<"/[lang]/production/delivery-notes">) {
  const { messages } = localizationFor((await params).lang);
  return (
    <Screen title={messages.screens.deliveryNotes}>
      <DeliveryNotesScreen />
    </Screen>
  );
}

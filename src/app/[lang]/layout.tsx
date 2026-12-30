import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { AppProviders } from "@/components/app-providers";
import { DemoNotice } from "@/components/demo-notice";
import { isLanguage, LANGUAGES } from "@/i18n/languages";
import { localizationFor } from "@/i18n/localization";
import "../globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const ensureStatic = "navigation";

export const viewport: Viewport = { themeColor: "#edf0ef" };

export function generateStaticParams() {
  return LANGUAGES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { messages } = localizationFor((await params).lang);
  return {
    title: { default: messages.bakeryName, template: `%s | ${messages.bakeryName}` },
    description: messages.description,
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]"> & { children: ReactNode }) {
  const { lang } = await params;
  if (!isLanguage(lang)) notFound();
  return (
    <html lang={lang} className={archivo.variable}>
      <body>
        <AppProviders language={lang}>
          <AppHeader />
          {children}
          <DemoNotice />
        </AppProviders>
      </body>
    </html>
  );
}

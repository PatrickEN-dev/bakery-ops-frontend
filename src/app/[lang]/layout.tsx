import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/app-providers";
import { Sidebar } from "@/components/shell/sidebar";
import { TabBar } from "@/components/shell/tab-bar";
import { isLanguage, LANGUAGES } from "@/i18n/languages";
import { localizationFor } from "@/i18n/localization";
import "../globals.css";

const hankenGrotesk = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

export const ensureStatic = "navigation";

export const viewport: Viewport = { themeColor: "#f2f4f5" };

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

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[lang]"> & { children: ReactNode }) {
  const { lang } = await params;
  if (!isLanguage(lang)) notFound();
  return (
    <html lang={lang} className={hankenGrotesk.variable}>
      <body>
        <a
          href="#content"
          className="sr-only z-50 rounded-control bg-white px-3 py-2 font-medium underline focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {localizationFor(lang).messages.skipToContent}
        </a>
        <AppProviders language={lang}>
          <div className="sheet:grid sheet:min-h-dvh sheet:grid-cols-[5.5rem_minmax(0,1fr)] wide:grid-cols-[14rem_minmax(0,1fr)]">
            <Sidebar />
            <div id="content" tabIndex={-1} className="min-w-0 outline-none">
              {children}
            </div>
          </div>
          <TabBar />
        </AppProviders>
      </body>
    </html>
  );
}

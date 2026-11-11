import type { Metadata, Viewport } from "next";
import { Aref_Ruqaa, Noto_Kufi_Arabic } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SITE_URL, jsonLd, organizationJsonLd } from "@/lib/seo";
import "../globals.css";

const aref = Aref_Ruqaa({ weight: ["700"], subsets: ["arabic", "latin"], variable: "--font-aref", display: "swap" });
const kufi = Noto_Kufi_Arabic({ weight: ["400", "600", "700"], subsets: ["arabic", "latin"], variable: "--font-kufi", display: "swap" });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const brand = locale === "ar" ? "جمعية" : "Gameya";
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("title"), template: `%s · ${brand}` },
    description: t("description"),
    applicationName: brand,
    manifest: "/manifest.webmanifest",
    icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
    openGraph: {
      type: "website",
      locale: locale === "ar" ? "ar_EG" : "en_US",
      siteName: brand,
      title: t("title"),
      description: t("description"),
      images: [{ url: "/images/og-balcony.jpg", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
    alternates: { languages: { ar: "/", en: "/en" } },
  };
}

export const viewport: Viewport = { themeColor: "#A63F1F", width: "device-width", initialScale: 1 };

const CLIENT_NAMESPACES = ["common", "nav", "how", "blog", "contact", "login", "join", "joinX", "appX", "admin", "profile", "errors"];

const SW = "if('serviceWorker' in navigator&&location.hostname!=='localhost'){addEventListener('load',function(){navigator.serviceWorker.register('/sw.js')})}";

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "common" });
  // Only namespaces used by client components are sent to the browser.
  const all = await getMessages();
  const clientMessages = Object.fromEntries(CLIENT_NAMESPACES.filter((k) => k in all).map((k) => [k, all[k]]));

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={`${aref.variable} ${kufi.variable}`}>
      <body className="bg-cream text-ink font-body antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:bg-paper focus:p-3 focus:border-2 focus:border-ink"
        >
          {t("skip")}
        </a>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationJsonLd(locale)) }} />
        <NextIntlClientProvider messages={clientMessages}>{children}</NextIntlClientProvider>
        <script dangerouslySetInnerHTML={{ __html: SW }} />
      </body>
    </html>
  );
}
